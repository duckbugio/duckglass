"""Build a data-free native bridge smoke application with the installed Apple SDK."""
from pathlib import Path
import plistlib
import subprocess
import sys

platform = sys.argv[1]
root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[2]).resolve()
sdk = "macosx" if platform == "macos" else "iphonesimulator"
sysroot = subprocess.check_output(["xcrun", "--sdk", sdk, "--show-sdk-path"], text=True).strip()
app = output / ("NativeGlassSmoke-macOS.app" if platform == "macos" else "NativeGlassSmoke-iOS.app")
contents = app / "Contents" if platform == "macos" else app
binary = contents / "MacOS" / "NativeGlassSmoke" if platform == "macos" else contents / "NativeGlassSmoke"
binary.parent.mkdir(parents=True, exist_ok=True)
info = {"CFBundleIdentifier": "io.duckbug.nativeglass.smoke", "CFBundleName": "NativeGlassSmoke", "CFBundleDisplayName": "Native Glass", "CFBundleExecutable": "NativeGlassSmoke", "CFBundlePackageType": "APPL", "CFBundleVersion": "1", "CFBundleShortVersionString": "1.0", "NSHighResolutionCapable": True}
if platform != "macos":
    info.update({"LSRequiresIPhoneOS": True, "MinimumOSVersion": "15.0", "UIDeviceFamily": [1, 2], "UIApplicationSceneManifest": {"UIApplicationSupportsMultipleScenes": False, "UISceneConfigurations": {}}, "UILaunchScreen": {}})
(contents / "Info.plist").write_bytes(plistlib.dumps(info))
target = "arm64-apple-macos12.0" if platform == "macos" else "arm64-apple-ios15.0-simulator"
swift_object = output / ("GlassSegments-" + platform + ".o")
subprocess.run(["xcrun", "--sdk", sdk, "swiftc", "-target", target, "-sdk", sysroot, "-parse-as-library", "-emit-object", str(root / "native/GlassSegments.swift"), "-o", str(swift_object)], check=True)
swiftc = Path(subprocess.check_output(["xcrun", "--find", "swiftc"], text=True).strip())
swift_lib = swiftc.parent.parent / "lib" / "swift" / sdk
args = ["xcrun", "--sdk", sdk, "clang", "-target", target, "-isysroot", sysroot, "-fobjc-arc", "-fblocks", "-fmodules", str(root / "native/GlassBridge.m"), str(root / "examples/AppleSmoke.m"), str(swift_object), "-L", str(swift_lib), "-lswiftCore", "-framework", "SwiftUI", "-o", str(binary)]
for framework in ["Foundation", "WebKit", "QuartzCore", "AppKit" if platform == "macos" else "UIKit"]:
    args += ["-framework", framework]
subprocess.run(args, check=True)
subprocess.run(["codesign", "--force", "--sign", "-", str(app)], check=True)
print(app)
