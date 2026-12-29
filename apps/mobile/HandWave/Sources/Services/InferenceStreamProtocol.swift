import Foundation

/// The stream's wire format. The generated models cannot express a tagged
/// union or a frame list with gaps, so these three are written by hand.
enum StreamMessage: Sendable {
  case ready
  case caption(InferenceStreamCaptionMessage)
  case error(String)

  static func decode(from data: Data) throws -> Self {
    let decoder = JSONDecoder()
    switch try decoder.decode(Header.self, from: data).type {
    case "ready": return .ready
    case "caption":
      return .caption(try decoder.decode(InferenceStreamCaptionMessage.self, from: data))
    case "error":
      return .error(try decoder.decode(InferenceStreamErrorMessage.self, from: data).detail)
    case let type: throw UnknownType(type: type)
    }
  }

  private struct Header: Decodable {
    let type: String
  }

  private struct UnknownType: Error {
    let type: String
  }
}

/// One entry for each tick of the fixed frame rate. Nil means no hand in view.
struct StreamFrames: Encodable, Sendable {
  let type = "frames"
  let frames: [InferenceLandmarkFrameItem?]
}
