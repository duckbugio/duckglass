import Foundation
import SwiftUI
#if os(macOS)
import AppKit
private typealias SegmentImage = NSImage
#else
import UIKit
private typealias SegmentImage = UIImage
#endif

private struct SegmentItem: Decodable, Equatable, Identifiable {
    let id: String
    let title: String
    let symbol: String
    let placement: String?
    let badgeText: String?
    let selected: Bool?
    let disabled: Bool?
    let imageTemplate: Bool?
    let iconSize: CGFloat?
}

private struct SegmentConfiguration: Decodable {
    let items: [SegmentItem]
    let selectedId: String?
}

@available(iOS 26.0, macOS 26.0, *)
private final class SegmentModel: ObservableObject {
    @Published var items: [SegmentItem] = []
    @Published var images: [String: SegmentImage] = [:]
    @Published var selection = ""
    /// Where the pages below stand between two segments while a finger moves them.
    @Published var position: CGFloat?
    /// The pages are watched in their own scroll, so the mark needs no round trip through the page.
    @Published var follows = false
    var onAction: (String) -> Void = { _ in }
#if !os(macOS)
    private weak var pager: UIScrollView?
    private var observation: NSKeyValueObservation?

    private func matches(_ view: UIScrollView, pages: Int) -> Bool {
        view.window != nil && view.bounds.width > 1 &&
            abs(view.contentSize.width - view.bounds.width * CGFloat(pages)) < 2
    }

    private func findPager(in view: UIView, pages: Int) -> UIScrollView? {
        for child in view.subviews.reversed() {
            if let scroll = child as? UIScrollView, matches(scroll, pages: pages) { return scroll }
            if let found = findPager(in: child, pages: pages) { return found }
        }
        return nil
    }

    /// Finds the pages of these segments: the scroll that is exactly as many screens wide.
    func follow(in webview: UIView) {
        let pages = items.filter { $0.placement != "trailing" }.count
        if let pager, matches(pager, pages: pages) { return }
        observation = nil
        pager = pages > 1 ? findPager(in: webview, pages: pages) : nil
        guard let pager else {
            if follows { follows = false; position = nil }
            return
        }
        if !follows { follows = true }
        observation = pager.observe(\.contentOffset, options: [.initial, .new]) { [weak self] view, _ in
            MainActor.assumeIsolated {
                guard let self, view.bounds.width > 1 else { return }
                let next = view.contentOffset.x / view.bounds.width
                if self.position != next { self.position = next }
            }
        }
    }

    func stopFollowing() {
        observation = nil
        pager = nil
    }
#endif

    func update(_ configuration: SegmentConfiguration, images: [String: SegmentImage]) {
        if items != configuration.items { items = configuration.items }
        if self.images != images { self.images = images }
        let selection = configuration.items.first { $0.placement != "trailing" && ($0.selected == true || $0.id == configuration.selectedId) }?.id ?? ""
        if self.selection != selection { self.selection = selection }
    }
}

@available(iOS 26.0, macOS 26.0, *)
private struct SegmentContent: View {
    @ObservedObject var model: SegmentModel

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorScheme) private var colorScheme
    @State private var frames: [String: CGRect] = [:]
    /// Each segment's own width, to give every segment the widest one's, as the system control does.
    @State private var naturalWidths: [String: CGFloat] = [:]
    @State private var contentWidth: CGFloat?
    @State private var visibleIDs: Set<String> = []
    @State private var isScrolling = false

    private var segments: [SegmentItem] { model.items.filter { $0.placement != "trailing" } }

    /// The system control's segments are equal: the widest label sets them all.
    private var segmentWidth: CGFloat { max(44, (naturalWidths.values.max() ?? 0) + 24) }

    /// The selection's thumb is the system's: white over the track in light, a raised grey in dark.
    private var thumb: Color { colorScheme == .dark ? Color(white: 0.39) : .white }

    private var markedID: String {
        guard let position = model.position, !segments.isEmpty else { return model.selection }
        return segments[min(max(Int(position.rounded()), 0), segments.count - 1)].id
    }

    /// The mark of the selection, or between its neighbours while the pages are dragged.
    private var mark: CGRect? {
        guard let position = model.position, !segments.isEmpty else { return frames[model.selection] }
        let place = min(max(position, 0), CGFloat(segments.count - 1))
        let index = Int(place)
        guard let from = frames[segments[index].id],
              let to = frames[segments[min(index + 1, segments.count - 1)].id] else { return frames[model.selection] }
        let share = place - CGFloat(index)
        return CGRect(
            x: from.minX + (to.minX - from.minX) * share, y: from.minY,
            width: from.width + (to.width - from.width) * share, height: from.height
        )
    }

    private func select(_ item: SegmentItem) {
        if item.placement != "trailing" {
            model.selection = item.id
        }
        model.onAction(item.id)
    }

    @ViewBuilder
    private func icon(_ item: SegmentItem) -> some View {
        if let artwork = model.images[item.id] {
#if os(macOS)
            let image = Image(nsImage: artwork)
#else
            let image = Image(uiImage: artwork)
#endif
            image.renderingMode(item.imageTemplate == false ? .original : .template)
                .resizable()
                .frame(width: item.iconSize ?? 16, height: item.iconSize ?? 16)
        } else if !item.symbol.isEmpty {
            Image(systemName: item.symbol)
        }
    }

    var body: some View {
        GeometryReader { geometry in
            let inset: CGFloat = 4
            let viewportWidth = min(geometry.size.width, contentWidth ?? geometry.size.width)
            ScrollViewReader { proxy in
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 0) {
                        ForEach(model.items) { item in
                            Button(action: { select(item) }) {
                                HStack(spacing: 4) {
                                    icon(item)
                                    if item.placement != "trailing" {
                                        Text(item.title)
                                            .font(.subheadline.weight(item.id == markedID ? .semibold : .medium))
                                            .fixedSize()
                                        if let count = item.badgeText, !count.isEmpty {
                                            Text(count)
                                                .font(.caption.weight(.semibold))
                                                .padding(.horizontal, 6)
                                                .padding(.vertical, 2)
                                                .background(.primary.opacity(0.10), in: Capsule())
                                        }
                                    }
                                }
                                .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width in
                                    if item.placement != "trailing" { naturalWidths[item.id] = width }
                                }
                                .foregroundStyle(.primary)
                                .padding(.horizontal, 10)
                                .frame(minWidth: item.placement == "trailing" ? 44 : segmentWidth, minHeight: geometry.size.height)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            .onGeometryChange(for: CGRect.self) { $0.frame(in: .named("segments")) } action: { frames[item.id] = $0 }
                            .disabled(item.disabled == true)
                            .accessibilityLabel(item.title)
                            .accessibilityValue(item.badgeText ?? "")
                            .accessibilityAddTraits(item.id == model.selection ? .isSelected : [])
                            .id(item.id)
                        }
                    }
                    .background(alignment: .topLeading) {
                        if let mark {
                            Capsule()
                                .fill(thumb)
                                .shadow(color: .black.opacity(colorScheme == .dark ? 0 : 0.12), radius: 4, y: 1)
                                .frame(width: mark.width, height: max(0, mark.height - inset * 2))
                                .offset(x: mark.minX, y: mark.minY + inset)
                        }
                    }
                    .coordinateSpace(.named("segments"))
                    .animation(
                        reduceMotion || model.follows ? nil : .spring(response: 0.3, dampingFraction: 0.85),
                        value: model.selection
                    )
                    .scrollTargetLayout()
                    .padding(.horizontal, inset)
                    .onChange(of: model.items.map(\.id)) { _, ids in
                        naturalWidths = naturalWidths.filter { ids.contains($0.key) }
                    }
                    .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { contentWidth = $0 }
                }
                .frame(width: viewportWidth)
                .onScrollTargetVisibilityChange(idType: String.self, threshold: 0.01) { visibleIDs = Set($0) }
                .onScrollPhaseChange { _, phase in isScrolling = phase.isScrolling }
                .clipShape(Capsule())
                .background { Capsule().fill(.clear).glassEffect() }
                .frame(maxWidth: .infinity)
                .onAppear { if !model.selection.isEmpty { proxy.scrollTo(model.selection, anchor: .center) } }
                .onChange(of: model.selection) { _, selection in
                    if !selection.isEmpty {
                        withAnimation(reduceMotion ? nil : .spring(response: 0.3, dampingFraction: 0.85)) {
                            proxy.scrollTo(selection, anchor: .center)
                        }
                    }
                }
                .onChange(of: model.items) { _, _ in
                    if !isScrolling && visibleIDs.contains(model.selection) {
                        proxy.scrollTo(model.selection, anchor: .center)
                    }
                }
                .onChange(of: viewportWidth) { _, _ in
                    if !model.selection.isEmpty { proxy.scrollTo(model.selection, anchor: .center) }
                }
            }
        }
    }
}

@available(iOS 26.0, macOS 26.0, *)
private final class SegmentHost {
    let model = SegmentModel()
#if os(macOS)
    lazy var view = NSHostingView(rootView: SegmentContent(model: model))
#else
    lazy var controller = UIHostingController(rootView: SegmentContent(model: model))
    var view: UIView { controller.view }
#endif
}

typealias SegmentCallback = @convention(c) (UnsafeMutableRawPointer?, UnsafePointer<CChar>?) -> Void

@_cdecl("ng_segments_create")
func ngSegmentsCreate(_ context: UnsafeMutableRawPointer?, _ callback: @escaping SegmentCallback) -> UnsafeMutableRawPointer? {
    guard #available(iOS 26.0, macOS 26.0, *) else { return nil }
    let host = SegmentHost()
    host.model.onAction = { id in id.withCString { callback(context, $0) } }
#if !os(macOS)
    host.view.backgroundColor = .clear
#endif
    return Unmanaged.passRetained(host).toOpaque()
}

@_cdecl("ng_segments_view")
func ngSegmentsView(_ pointer: UnsafeMutableRawPointer) -> UnsafeMutableRawPointer? {
    guard #available(iOS 26.0, macOS 26.0, *) else { return nil }
    let host = Unmanaged<SegmentHost>.fromOpaque(pointer).takeUnretainedValue()
    return Unmanaged.passUnretained(host.view).toOpaque()
}

@_cdecl("ng_segments_update")
func ngSegmentsUpdate(
    _ pointer: UnsafeMutableRawPointer,
    _ json: UnsafePointer<CChar>,
    _ images: UnsafeRawPointer
) {
    guard #available(iOS 26.0, macOS 26.0, *),
          let data = String(validatingUTF8: json)?.data(using: .utf8),
          let configuration = try? JSONDecoder().decode(SegmentConfiguration.self, from: data) else { return }
    let artwork = Unmanaged<NSDictionary>.fromOpaque(images).takeUnretainedValue()
    let host = Unmanaged<SegmentHost>.fromOpaque(pointer).takeUnretainedValue()
    host.model.update(configuration, images: artwork as? [String: SegmentImage] ?? [:])
}

@_cdecl("ng_segments_position")
func ngSegmentsPosition(_ pointer: UnsafeMutableRawPointer, _ position: Double) {
    guard #available(iOS 26.0, macOS 26.0, *) else { return }
    let model = Unmanaged<SegmentHost>.fromOpaque(pointer).takeUnretainedValue().model
    let next = position.isNaN ? nil : CGFloat(position)
    if !model.follows && model.position != next { model.position = next }
}

@_cdecl("ng_segments_follow")
func ngSegmentsFollow(_ pointer: UnsafeMutableRawPointer, _ webview: UnsafeMutableRawPointer) {
#if !os(macOS)
    guard #available(iOS 26.0, *) else { return }
    let host = Unmanaged<SegmentHost>.fromOpaque(pointer).takeUnretainedValue()
    host.model.follow(in: Unmanaged<UIView>.fromOpaque(webview).takeUnretainedValue())
#endif
}

@_cdecl("ng_segments_controller")
func ngSegmentsController(_ pointer: UnsafeMutableRawPointer) -> UnsafeMutableRawPointer? {
#if os(macOS)
    return nil
#else
    guard #available(iOS 26.0, *) else { return nil }
    let host = Unmanaged<SegmentHost>.fromOpaque(pointer).takeUnretainedValue()
    return Unmanaged.passUnretained(host.controller).toOpaque()
#endif
}

@_cdecl("ng_segments_invalidate")
func ngSegmentsInvalidate(_ pointer: UnsafeMutableRawPointer) {
    guard #available(iOS 26.0, macOS 26.0, *) else { return }
    let model = Unmanaged<SegmentHost>.fromOpaque(pointer).takeUnretainedValue().model
    model.onAction = { _ in }
#if !os(macOS)
    model.stopFollowing()
#endif
}

@_cdecl("ng_segments_release")
func ngSegmentsRelease(_ pointer: UnsafeMutableRawPointer) {
    guard #available(iOS 26.0, macOS 26.0, *) else { return }
    let host = Unmanaged<SegmentHost>.fromOpaque(pointer).takeUnretainedValue()
    host.model.onAction = { _ in }
    Unmanaged<SegmentHost>.fromOpaque(pointer).release()
}
