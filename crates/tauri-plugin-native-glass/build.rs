fn main() {
    tauri_plugin::Builder::new(&[
        "capabilities",
        "set_tint",
        "set_navigation",
        "move_navigation",
        "position_segments",
        "remove_navigation",
        "focus_element",
        "focus_navigation_item",
        "open_picker",
        "present_sheet",
        "share",
        "capture",
        "pick_date",
        "cancel_menu_gesture",
        "prepare_presentation",
        "show_presentation",
        "update_presentation",
        "close_presentation",
        "frame_presentation",
    ])
    .build();
    println!("cargo:rerun-if-changed=native/GlassBridge.m");
    println!("cargo:rerun-if-changed=native/GlassSegments.swift");
    println!("cargo:rerun-if-changed=native/GlassInputs.m");
    println!("cargo:rerun-if-changed=native/GlassTextArea.m");
    println!("cargo:rerun-if-changed=native/GlassTabAnimation.m");
    println!("cargo:rerun-if-changed=native/GlassSheets.m");
    println!("cargo:rerun-if-changed=native/GlassShare.m");
    println!("cargo:rerun-if-changed=native/GlassCapture.m");
    println!("cargo:rerun-if-changed=native/GlassDates.m");
    println!("cargo:rerun-if-changed=native/GlassPresentations.m");
    let platform = std::env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    if platform == "macos" || platform == "ios" {
        let target = std::env::var("TARGET").expect("TARGET");
        let arch = if target.starts_with("aarch64") {
            "arm64"
        } else {
            "x86_64"
        };
        let simulator = target.ends_with("-sim") || (platform == "ios" && arch == "x86_64");
        let sdk = if platform == "macos" {
            "macosx"
        } else if simulator {
            "iphonesimulator"
        } else {
            "iphoneos"
        };
        let version = if platform == "macos" {
            if arch == "arm64" {
                "11.0"
            } else {
                "10.13"
            }
        } else {
            "15.0"
        };
        let swift_target = if platform == "macos" {
            format!("{arch}-apple-macos{version}")
        } else if simulator {
            format!("{arch}-apple-ios{version}-simulator")
        } else {
            format!("{arch}-apple-ios{version}")
        };
        let output = std::path::PathBuf::from(std::env::var("OUT_DIR").expect("OUT_DIR"))
            .join("GlassSegments.o");
        let optimization = if std::env::var("OPT_LEVEL").as_deref() == Ok("0") {
            "-Onone"
        } else {
            "-O"
        };
        let mut swift_command = std::process::Command::new("xcrun");
        swift_command.args(["--sdk", sdk, "swiftc"]);
        let status = swift_command
            .args([
                "-target",
                &swift_target,
                "-parse-as-library",
                optimization,
                "-emit-object",
                "native/GlassSegments.swift",
                "-o",
            ])
            .arg(&output)
            .status()
            .expect("run swiftc");
        assert!(status.success(), "SwiftUI bridge compilation failed");
        cc::Build::new()
            .file("native/GlassBridge.m")
            .object(&output)
            .flag("-fobjc-arc")
            .flag("-fmodules")
            .flag("-fblocks")
            .warnings(true)
            .compile("native_glass_bridge");
        for framework in ["Foundation", "WebKit", "QuartzCore", "SwiftUI"] {
            println!("cargo:rustc-link-lib=framework={framework}");
        }
        let swiftc = std::process::Command::new("xcrun")
            .args(["--find", "swiftc"])
            .output()
            .expect("find swiftc");
        let swiftc = std::path::PathBuf::from(
            String::from_utf8(swiftc.stdout)
                .expect("swiftc path")
                .trim(),
        );
        let swift_lib = swiftc
            .parent()
            .expect("swift bin")
            .parent()
            .expect("toolchain")
            .join("lib/swift")
            .join(sdk);
        println!("cargo:rustc-link-search=native={}", swift_lib.display());
        println!("cargo:rustc-link-lib=dylib=swiftCore");
        println!(
            "cargo:rustc-link-lib=framework={}",
            if platform == "macos" {
                "AppKit"
            } else {
                "UIKit"
            }
        );
    }
}
