# Outfielder for iOS

Outfielder uses the camera on an iPhone or Meta glasses to recognize signs.

## Setup

Install Xcode 26 or later, Tuist, and CocoaPods.

1. Complete the [setup procedure](../../README.MD#setup).
2. Copy the configuration file from the root directory:

```sh
cp apps/mobile/Configurations/HandWave.xcconfig.example apps/mobile/Configurations/HandWave.xcconfig
```

3. Enter your Meta credentials and Apple team ID in `HandWave.xcconfig`.
4. Run `pnpm dev:mobile` to start the service.
5. In a second terminal, run `moon run mobile:open` from the root directory.

Run `WebSocketDeadlineTests` in Xcode to check the send timeout. Use an iPhone to check the camera and speech output.
