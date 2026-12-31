import Foundation

/// One anonymous ID per capture attempt. Only the web proxy holds the PostHog token.
struct CaptureAnalytics {
  private struct Request: Encodable {
    let id: UUID
    let data: [String: String]
  }

  private static let session: URLSession = {
    let config = URLSessionConfiguration.ephemeral
    config.httpShouldSetCookies = false
    config.urlCache = nil
    config.timeoutIntervalForResource = 5
    return URLSession(configuration: config)
  }()

  private let id = UUID()
  private var camera: String
  private var startedAt: ContinuousClock.Instant?
  private var connected = false
  private var reportedFailure = false
  private var partial = false
  private var committed = false

  init(source: StreamModel.Source) {
    camera = source == .phone ? "back" : "glasses"
    send("capture_requested", ["source": "camera"])
  }

  mutating func frame(_ output: RecognitionOutput) {
    if camera != "glasses" {
      let next = output.mirrorPreview ? "front" : "back"
      if camera != next {
        stopped("switch")
        camera = next
        startedAt = nil
      }
    }
    if startedAt == nil {
      startedAt = .now
      send("capture_started", ["source": "camera"])
    }
    if output.isReady != connected {
      connected = output.isReady
      send(connected ? "recognition_connected" : "recognition_interrupted")
      reportedFailure = true
    } else if output.backendFailure != nil && !reportedFailure {
      reportedFailure = true
      send("recognition_failed")
    }
  }

  mutating func caption(_ event: RecognitionEvent) {
    switch event {
    case .partial where !partial:
      partial = true
      send("first_partial_caption")
    case .finalized where !committed:
      committed = true
      send("first_committed_caption")
    default: break
    }
  }

  func end(_ reason: StreamStopReason, failure: PhoneCamera.Failure?) {
    if startedAt == nil {
      switch reason {
      case .startupFailed, .streamError, .sessionError, .streamStateStopped:
        let category =
          switch failure {
          case .denied: "denied_or_cancelled"
          case .unavailable: "unavailable"
          default: "other"
          }
        send("capture_failed", ["source": "camera", "reason": category])
      default: send("capture_cancelled")
      }
      return
    }
    switch reason {
    case .requested: stopped("user")
    case .appBackgrounded, .appTerminated: stopped("page_exit")
    default: stopped("track_ended")
    }
  }

  private func stopped(_ reason: String) {
    guard let startedAt else { return }
    let seconds = startedAt.duration(to: .now).components.seconds
    let duration =
      switch seconds {
      case ..<10: "under_10s"
      case ..<60: "under_1m"
      case ..<300: "under_5m"
      default: "5m_plus"
      }
    send("capture_stopped", ["source": "camera", "reason": reason, "duration": duration])
  }

  private func send(_ event: String, _ properties: [String: String] = [:]) {
    #if !DEBUG
    guard !UserDefaults.standard.bool(forKey: AppSettingKey.disableAnalytics) else { return }
    var data = properties
    data["event"] = event
    var request = URLRequest(url: URL(string: "https://handwave.sh/api/events")!)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue(camera, forHTTPHeaderField: "X-HandWave-iOS-Camera")
    guard let body = try? JSONEncoder().encode(Request(id: id, data: data)) else { return }
    request.httpBody = body
    Self.session.dataTask(with: request).resume()
    #endif
  }
}
