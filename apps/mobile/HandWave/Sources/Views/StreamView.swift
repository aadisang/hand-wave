import SwiftUI
import UIKit

struct StreamView: View {
  @Environment(AppModel.self) private var appModel

  var body: some View {
    StreamContent(
      source: appModel.stream.activeSource ?? appModel.stream.source,
      isStreaming: appModel.stream.isStreaming,
      current: appModel.stream.current,
      speakingText: appModel.stream.speakingText,
      framingMessage: appModel.stream.framingMessage,
      backendMessage: appModel.stream.backendMessage,
      loadingMessage: appModel.stream.loadingMessage,
      rotateCamera: appModel.stream.rotateCamera,
      stop: { await appModel.stream.stop() }
    )
  }
}

private struct StreamContent: View {
  private enum OverlayPresentation: Equatable {
    case absent
    case prediction
    case speaking
    case framing
    case backend
    case loading
  }

  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  let source: StreamModel.Source
  let isStreaming: Bool
  let current: Prediction?
  let speakingText: String?
  let framingMessage: String?
  let backendMessage: String?
  let loadingMessage: String?
  let rotateCamera: () async -> Void
  let stop: () async -> Void

  private var overlayPresentation: OverlayPresentation {
    if backendMessage != nil { return .backend }
    if loadingMessage != nil { return .loading }
    if speakingText != nil { return .speaking }
    if current != nil { return .prediction }
    if framingMessage != nil { return .framing }
    return .absent
  }

  var body: some View {
    ZStack {
      CameraPreview(source: source).ignoresSafeArea()

      VStack(spacing: 0) {
        if let backendMessage {
          Text(backendMessage)
            .font(.appFootnote)
            .foregroundStyle(.textPrimary)
            .multilineTextAlignment(.center)
            .padding(.horizontal, Spacing.md)
            .padding(.vertical, Spacing.sm)
            .glassEffect(.regular, in: .capsule)
        } else if let loadingMessage {
          LoadingStatus(message: loadingMessage)
        } else if let speakingText {
          PredictionOverlay(
            text: speakingText,
            isSpeaking: true,
            reduceMotion: reduceMotion
          )
        } else if let current {
          PredictionOverlay(
            text: current.text,
            isSpeaking: false,
            reduceMotion: reduceMotion
          )
        } else if let framingMessage {
          FramingHint(message: framingMessage)
        }
        Spacer(minLength: 0)
        ControlBar(
          canRotateCamera: source == .phone && isStreaming,
          rotateCamera: rotateCamera,
          stop: stop
        )
      }
      .padding(.horizontal, Spacing.lg)
      .padding(.vertical, Spacing.sm)
    }
    .background(.stage)
    .toolbar(.hidden, for: .navigationBar)
    .statusBarHidden()
    .animation(Motion.overlay, value: overlayPresentation)
  }
}

// Only this subtree observes frame-rate updates.
private struct CameraPreview: View {
  @Environment(AppModel.self) private var appModel
  @AppStorage(AppSettingKey.showsLandmarks) private var showsLandmarks = true
  @AppStorage(AppSettingKey.showsPoseLandmarks) private var showsPoseLandmarks = false
  let source: StreamModel.Source

  var body: some View {
    Color.stage
      .overlay {
        if let frame = appModel.stream.latestFrame {
          Image(uiImage: frame.preview)
            .resizable()
            .aspectRatio(contentMode: source == .phone ? .fill : .fit)
            .overlay {
              if showsLandmarks {
                LandmarkOverlay(frame: frame.overlay, showsPose: showsPoseLandmarks)
              }
            }
            .scaleEffect(x: frame.mirrorPreview ? -1 : 1, y: 1)
            .transaction { $0.animation = nil }
            .accessibilityHidden(true)
        } else {
          VStack(spacing: Spacing.lg) {
            Image(systemName: source == .phone ? "person.crop.rectangle" : "eyeglasses")
              .font(.system(size: 44, weight: .light))
              .foregroundStyle(Color(hex: 0x9EE7C8))
              .accessibilityHidden(true)
            Text(
              source == .phone
                ? "Keep your hands, face and shoulders in view."
                : "Look at the signer’s hands and face."
            )
            .font(.appCallout)
            .foregroundStyle(.textPrimary)
            .multilineTextAlignment(.center)
            .frame(maxWidth: 260)
          }
        }
      }
      .clipped()
  }
}

private struct LoadingStatus: View {
  let message: String

  var body: some View {
    HStack(spacing: Spacing.sm) {
      ProgressView().tint(.textPrimary)
      Text(message).font(.appFootnote)
    }
    .foregroundStyle(.textPrimary)
    .padding(.horizontal, Spacing.lg)
    .padding(.vertical, Spacing.md)
    .glassEffect(.regular, in: .capsule)
    .accessibilityElement(children: .combine)
  }
}

private struct FramingHint: View {
  let message: String

  var body: some View {
    Label(message, systemImage: "figure.stand")
      .font(.appFootnote)
      .foregroundStyle(.textPrimary)
      .multilineTextAlignment(.center)
      .padding(.horizontal, Spacing.lg)
      .padding(.vertical, Spacing.md)
      .glassEffect(.regular, in: .capsule)
      .accessibilityLabel(message)
  }
}

private struct PredictionOverlay: View {
  let text: String
  let isSpeaking: Bool
  let reduceMotion: Bool

  var body: some View {
    if reduceMotion {
      overlay.transition(.opacity)
    } else {
      overlay.transition(.blurReplace.combined(with: .scale(0.98, anchor: .top)))
    }
  }

  private var overlay: some View {
    HStack(spacing: Spacing.sm) {
      if isSpeaking {
        if reduceMotion {
          speakingGlyph.transition(.opacity)
        } else {
          speakingGlyph.transition(.scale(scale: 0.94).combined(with: .opacity))
        }
      }

      Text(text)
        .font(.satoshi(22, .semibold))
        .foregroundStyle(.textPrimary)
        .lineLimit(1)
        .minimumScaleFactor(0.6)
    }
    .padding(.horizontal, Spacing.xl)
    .padding(.vertical, Spacing.md)
    .glassEffect(.regular, in: .capsule)
    .accessibilityElement(children: .combine)
    .accessibilityLabel(isSpeaking ? "\(text), speaking" : text)
  }

  private var speakingGlyph: some View {
    Image(systemName: "speaker.wave.2.fill")
      .font(.system(size: 15, weight: .semibold))
      .foregroundStyle(.textPrimary)
      .imageScale(.medium)
  }
}

private struct ControlBar: View {
  let canRotateCamera: Bool
  let rotateCamera: () async -> Void
  let stop: () async -> Void

  var body: some View {
    GlassEffectContainer(spacing: Spacing.sm) {
      HStack(spacing: Spacing.sm) {
        Button(role: .destructive) {
          Task { await stop() }
        } label: {
          Label("Stop", systemImage: "stop.fill")
            .font(.satoshi(15, .semibold))
        }
        .buttonStyle(.glassProminent)
        .tint(.red)

        if canRotateCamera {
          Button {
            Task { await rotateCamera() }
          } label: {
            Image(systemName: "arrow.triangle.2.circlepath.camera")
              .font(.body)
          }
          .buttonStyle(.glass)
          .accessibilityLabel("Switch camera")
        }
      }
      .controlSize(.large)
      .buttonBorderShape(.capsule)
    }
  }
}
