import Foundation

/// The stream's transport: frames go out, captions come back.
actor InferClient {
  typealias CaptionHandler = @Sendable (InferenceStreamCaptionMessage) async -> Void
  typealias FailureHandler = @Sendable (InferenceFailure) async -> Void

  private static let handshakeTimeout: Duration = .seconds(120)
  private static let sendTimeout: Duration = .seconds(30)

  private let baseURL = InferClient.configuredURL
  private var socket: URLSessionWebSocketTask?
  private var receiver: Task<Void, Never>?

  /// Connects and waits until the service is ready for frames. Later captions
  /// go to `onCaption`. A connection that drops after this reports `onFailure` once.
  func open(
    onCaption: @escaping CaptionHandler,
    onFailure: @escaping FailureHandler
  ) async throws(InferenceFailure) {
    close()
    let task = Self.webSocketSession.webSocketTask(
      with: try webSocketURL(), protocols: ["handwave.v2"])
    socket = task
    task.resume()

    let first = try await deadline(Self.handshakeTimeout, on: task) {
      try StreamMessage.decode(from: try await task.receive().data)
    }
    guard task === socket else { throw .cancelled }
    guard case .ready = first else {
      close()
      throw .unexpected("Inference stream handshake failed.")
    }
    AppLog.inference.notice("Inference WebSocket connected")

    receiver = Task { [weak self] in
      do {
        while true {
          switch try StreamMessage.decode(from: try await task.receive().data) {
          case .caption(let caption): await onCaption(caption)
          case .error(let detail):
            AppLog.inference.error("Recognition failed: \(detail, privacy: .private)")
          case .ready: break
          }
        }
      } catch {
        guard !Task.isCancelled, await self?.drop(task) == true else { return }
        await onFailure(
          error is DecodingError
            ? .decodeResponseFailed(error.localizedDescription)
            : .requestFailed(error.localizedDescription))
      }
    }
  }

  func send(_ request: some Encodable & Sendable) async throws(InferenceFailure) {
    guard let task = socket else { throw .requestFailed("The inference stream is closed.") }
    let text: String
    do {
      text = String(decoding: try JSONEncoder().encode(request), as: UTF8.self)
    } catch {
      throw .encodeRequestFailed(error.localizedDescription)
    }
    try await deadline(Self.sendTimeout, on: task) {
      try await task.send(.string(text))
    }
  }

  func close() {
    receiver?.cancel()
    receiver = nil
    socket?.cancel(with: .goingAway, reason: nil)
    socket = nil
  }

  /// True if `task` was the live socket, which is now closed.
  private func drop(_ task: URLSessionWebSocketTask) -> Bool {
    guard task === socket else { return false }
    close()
    return true
  }

  /// Runs socket I/O under a deadline. A failure closes the socket.
  private func deadline<Value: Sendable>(
    _ timeout: Duration,
    on task: URLSessionWebSocketTask,
    _ operation: @escaping @Sendable () async throws -> Value
  ) async throws(InferenceFailure) -> Value {
    do {
      return try await withWebSocketDeadline(
        timeout: timeout,
        cancel: { task.cancel(with: .goingAway, reason: nil) },
        operation: operation
      )
    } catch {
      _ = drop(task)
      AppLog.inference.error(
        "WebSocket inference failed: \(String(describing: error), privacy: .private)")
      if let failure = error as? InferenceFailure { throw failure }
      throw error is DecodingError
        ? .decodeResponseFailed(error.localizedDescription)
        : .requestFailed(error.localizedDescription)
    }
  }

  private func webSocketURL() throws(InferenceFailure) -> URL {
    guard let baseURL else { throw .missingBaseURL }
    guard baseURL.isUsableBackend else { throw .localhostOnDevice(baseURL) }
    guard let url = baseURL.webSocketURL(path: "/v1/stream") else { throw .missingBaseURL }
    return url
  }

  private static var configuredURL: URL? {
    guard let value = Bundle.main.object(forInfoDictionaryKey: "HandWaveInferenceURL") as? String,
      let url = URL(string: value), url.host() != nil
    else { return nil }
    return url
  }

  private static let webSocketSession: URLSession = {
    let configuration = URLSessionConfiguration.default
    configuration.waitsForConnectivity = false
    configuration.timeoutIntervalForRequest = 120
    configuration.timeoutIntervalForResource = 3_600
    return URLSession(configuration: configuration)
  }()
}

/// Covers connection establishment as well as I/O. Cancelling a task group alone
/// does not unblock URLSession WebSocket I/O; close the socket on timeout or stop.
func withWebSocketDeadline<Value: Sendable>(
  timeout: Duration,
  cancel: @escaping @Sendable () -> Void,
  operation: @escaping @Sendable () async throws -> Value
) async throws -> Value {
  try await withTaskCancellationHandler {
    try await withThrowingTaskGroup(of: Value.self) { group in
      defer { group.cancelAll() }
      group.addTask { try await operation() }
      group.addTask {
        try await Task.sleep(for: timeout)
        throw InferenceFailure.timedOut
      }
      do {
        guard let result = try await group.next() else { throw CancellationError() }
        try Task.checkCancellation()
        return result
      } catch {
        // Select the failure before closing the socket, since closing it can
        // release pending I/O with a different transport error.
        cancel()
        if Task.isCancelled { throw InferenceFailure.cancelled }
        throw error
      }
    }
  } onCancel: {
    cancel()
  }
}

extension URL {
  fileprivate var isUsableBackend: Bool {
    guard let host = host(percentEncoded: false)?.lowercased() else { return true }
    let loopback = host == "localhost" || host == "::1" || host.hasPrefix("127.")
    #if targetEnvironment(simulator)
    return true
    #else
    return !loopback
    #endif
  }

  fileprivate func webSocketURL(path: String) -> URL? {
    guard var components = URLComponents(url: self, resolvingAgainstBaseURL: false) else {
      return nil
    }
    switch components.scheme?.lowercased() {
    case "http": components.scheme = "ws"
    case "https": components.scheme = "wss"
    default: return nil
    }
    components.path = path
    return components.url
  }
}

extension URLSessionWebSocketTask.Message {
  fileprivate var data: Data {
    switch self {
    case .data(let value): value
    case .string(let value): Data(value.utf8)
    @unknown default: Data()
    }
  }
}
