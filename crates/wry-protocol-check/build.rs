fn main() {
    cc::Build::new()
        .file("protocol.m")
        .flag("-fobjc-arc")
        .flag("-fblocks")
        .compile("protocol_checks");
    println!("cargo:rustc-link-lib=framework=WebKit");
    println!("cargo:rustc-link-lib=framework=AppKit");
    println!("cargo:rerun-if-changed=protocol.m");
}
