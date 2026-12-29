import Foundation
import XCTest

@testable import HandWave

/// Real client/service verification. Synthetic landmarks do not verify sign accuracy.
final class BackendIntegrationTests: XCTestCase {
  @MainActor
  func testConfiguredBackendPreservesStreamBoundaries() async throws {
    var evidence: [String: Any] = [
      "scope":
        "Real Swift client and backend; synthetic landmarks; no camera or sign accuracy claim",
      "started_at": ISO8601DateFormatter().string(from: Date()),
    ]
    var steps: [[String: Any]] = []
    defer {
      evidence["steps"] = steps
      if let data = try? JSONSerialization.data(
        withJSONObject: evidence, options: [.prettyPrinted, .sortedKeys])
      {
        let attachment = XCTAttachment(data: data, uniformTypeIdentifier: "public.json")
        attachment.name = "client-service-evidence.json"
        attachment.lifetime = .keepAlways
        add(attachment)
      }
    }

    let configured = try XCTUnwrap(
      Bundle.main.object(forInfoDictionaryKey: "HandWaveInferenceURL") as? String)
    let url = try XCTUnwrap(URL(string: configured))
    _ = try XCTUnwrap(url.host(), "Start pnpm dev:mobile or supply the explicit test endpoint.")
    evidence["endpoint"] = configured
    let expected = try XCTUnwrap(
      Bundle(for: Self.self).object(
        forInfoDictionaryKey: "HandWaveExpectedDeploymentID") as? String)
    XCTAssertFalse(expected.isEmpty, "Supply HANDWAVE_DEPLOYMENT_ID to reject a stale backend.")
    evidence["expected_deployment_id"] = expected
    let (health, response) = try await URLSession.shared.data(
      from: url.appendingPathComponent("v1/health"))
    XCTAssertEqual((response as? HTTPURLResponse)?.statusCode, 200)
    let healthObject = try XCTUnwrap(JSONSerialization.jsonObject(with: health) as? [String: Any])
    evidence["health"] = healthObject
    XCTAssertEqual(healthObject["ok"] as? Bool, true)
    XCTAssertEqual(
      try XCTUnwrap(healthObject["deployment_id"] as? String), expected,
      "The endpoint runs a different backend revision.")

    let client = InferClient()
    let captions = Captions()
    addTeardownBlock { await client.close() }

    /// A hand that moves for `count` frames and then leaves the view.
    func sign(_ count: Int) -> StreamFrames {
      let moving = (0..<count).map { index in
        [Double](repeating: Double(index) * 0.01, count: 162)
      }
      return StreamFrames(frames: moving + Array(repeating: nil, count: InferCfg.Stream.lost + 1))
    }

    func exchange(_ name: String, epoch: Int) async throws {
      try await client.open(
        onCaption: { await captions.add($0) },
        onFailure: { await captions.fail($0) }
      )
      try await client.send(InferenceStreamResetRequest(type: .reset, epoch: epoch))
      // The first decode of a sign runs one frame after the minimum length.
      let frames = InferCfg.Stream.min + 1
      try await client.send(sign(frames))

      let decoded = try await captions.next()
      XCTAssertEqual(decoded.epoch, epoch)
      XCTAssertNotNil(decoded.trace?.prediction, "\(name): the model did not run")
      XCTAssertEqual(decoded.trace?.decode?.bufferedFrames, frames)
      let final = try await captions.next()
      XCTAssertEqual(final.trace?.finalize?.endpointReason, .landmarkLost)
      XCTAssertEqual(final.trace?.finalize?.segmentFrames, frames)
      steps.append([
        "step": name,
        "responses": try [decoded, final].map {
          try JSONSerialization.jsonObject(with: JSONEncoder().encode($0))
        },
      ])
    }

    try await exchange("service_segments_a_sign", epoch: 3)
    try await exchange("reconnect_starts_new_stream", epoch: 4)
  }
}

/// Captions in arrival order, for a test that reads them one at a time.
private actor Captions {
  private var received: [InferenceStreamCaptionMessage] = []
  private var failure: InferenceFailure?

  func add(_ caption: InferenceStreamCaptionMessage) {
    received.append(caption)
  }

  func fail(_ failure: InferenceFailure) {
    self.failure = failure
  }

  func next() async throws -> InferenceStreamCaptionMessage {
    let deadline = ContinuousClock.now + .seconds(60)
    while received.isEmpty {
      if let failure { throw failure }
      guard ContinuousClock.now < deadline else { throw InferenceFailure.timedOut }
      try await Task.sleep(for: .milliseconds(20))
    }
    return received.removeFirst()
  }
}
