use base64::Engine;
use serde::{Deserialize, Serialize};
use tauri::{
    plugin::{Builder, TauriPlugin},
    Manager, Runtime, Webview,
};

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NavigationItem {
    pub id: String,
    pub title: String,
    pub tooltip: Option<String>,
    #[serde(default)]
    pub hide_title: bool,
    pub symbol: String,
    pub image: Option<String>,
    pub image_template: Option<bool>,
    pub animation: Option<IconAnimation>,
    pub animation_key: Option<String>,
    #[serde(default)]
    pub frame: Rect,
    pub placement: Option<Placement>,
    pub glass_group: Option<String>,
    #[serde(default)]
    pub badge: u32,
    pub badge_text: Option<String>,
    #[serde(default)]
    pub indicators: Vec<Indicator>,
    #[serde(default)]
    pub disabled: bool,
    pub selected: Option<bool>,
    #[serde(default)]
    pub disclosure: bool,
    #[serde(default)]
    pub prominent: bool,
    pub title_alignment: Option<TitleAlignment>,
    pub icon_size: Option<f64>,
    pub font_size: Option<f64>,
    pub font_weight: Option<u16>,
    pub picker: Option<Picker>,
    pub search: Option<Search>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub text_area: Option<TextArea>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Placement {
    Leading,
    Trailing,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Indicator {
    Attention,
    Accent,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct IconAnimation {
    pub frames: Vec<String>,
    pub duration: f64,
}

impl IconAnimation {
    fn valid(&self) -> bool {
        self.duration.is_finite()
            && (0.1..=0.6).contains(&self.duration)
            && (2..=24).contains(&self.frames.len())
            && self.frames.iter().map(String::len).sum::<usize>() <= 262144
            && self.frames.iter().all(|frame| valid_picker_image(frame))
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TitleAlignment {
    Leading,
    Center,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickerItem {
    #[serde(default)]
    pub destructive: bool,
    #[serde(default)]
    pub image_template: bool,
    #[serde(default)]
    pub separator_before: bool,
    pub image: Option<String>,
    pub selection_mode: Option<PickerSelectionMode>,
    pub id: String,
    pub title: String,
    pub group: Option<String>,
    #[serde(default)]
    pub selected: bool,
    #[serde(default)]
    pub disabled: bool,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PickerSelectionMode {
    Single,
    Multiple,
    Toggle,
    Action,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Picker {
    #[serde(default)]
    pub dismiss_on_action: bool,
    pub title: String,
    #[serde(default)]
    pub multiple: bool,
    #[serde(default)]
    pub searchable: bool,
    pub query: Option<String>,
    pub search_placeholder: Option<String>,
    pub empty_text: Option<String>,
    #[serde(default)]
    pub loading: bool,
    /// A long or multiple-choice list: a sheet on a compact iPhone width.
    #[serde(default)]
    pub sheet: bool,
    pub items: Vec<PickerItem>,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Search {
    pub value: String,
    pub revision: Option<u64>,
    pub placeholder: Option<String>,
    #[serde(rename = "maxLength", skip_serializing_if = "Option::is_none")]
    pub max_length: Option<usize>,
}

/// A chat composer's multiline field. Offsets count UTF-16 units, as JavaScript and UIKit do.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextArea {
    pub value: String,
    pub revision: u64,
    pub placeholder: Option<String>,
    /// The height of one line and the height past which the text scrolls, in CSS pixels.
    pub min_height: f64,
    pub max_height: f64,
    /// Where the caret goes with this value; it stays where it is without one.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub caret: Option<u64>,
    /// An SF Symbol drawn at the trailing end; touches there reach the page's control under it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub accessory_symbol: Option<String>,
    /// Words being dictated: drawn at an offset, never part of the value.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ghost: Option<Ghost>,
    #[serde(default)]
    pub accepts_files: bool,
    /// Out of sight and reach, still editing: the keyboard stays up.
    #[serde(default)]
    pub concealed: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Ghost {
    pub text: String,
    pub at: u64,
    #[serde(default)]
    pub pulsing: bool,
}

impl TextArea {
    fn valid(&self) -> bool {
        let line = 1.0..=1_000.0;
        self.value.len() <= 1024 * 1024
            && self.placeholder.as_ref().is_none_or(|v| v.len() <= 512)
            && self
                .accessory_symbol
                .as_ref()
                .is_none_or(|v| v.len() <= 128)
            && self.ghost.as_ref().is_none_or(|v| v.text.len() <= 65536)
            && line.contains(&self.min_height)
            && line.contains(&self.max_height)
            && self.min_height <= self.max_height
    }
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Presentation {
    #[default]
    Buttons,
    TabBar,
    Search,
    TextInput,
    TextArea,
    Header,
    FilterRail,
    Segmented,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
pub struct Translation {
    pub x: f64,
    pub y: f64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Header {
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub control_size: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub search_leading_inset: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subtitle_symbol: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title_action_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title_accessibility_label: Option<String>,
    #[serde(default)]
    pub title_large: bool,
    #[serde(default)]
    pub title_disclosure: bool,
    /// How the title arrives: from the trailing edge on a push, from the leading one on Back.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub motion: Option<HeaderMotion>,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum HeaderMotion {
    Push,
    Pop,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Navigation {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub presentation_id: Option<String>,
    #[serde(default)]
    pub presentation: Presentation,
    pub id: String,
    #[serde(default)]
    pub generation: u64,
    pub edge_swipe_epoch: Option<String>,
    /// Opt-in to moving this surface by a pan from any point of it (the call pill).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub drag_epoch: Option<String>,
    pub frame: Rect,
    pub viewport: Rect,
    pub items: Vec<NavigationItem>,
    pub header: Option<Header>,
    pub selected_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub selected_tint: Option<u32>,
    /// App accent for prominent controls and counters, a packed 24-bit sRGB colour.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tint: Option<u32>,
    #[serde(default)]
    pub compact: bool,
    #[serde(default)]
    pub minimized: bool,
    /// CSS pixels the phone tab bar leaves free at its trailing edge (a docked search).
    #[serde(default)]
    pub trailing_inset: f64,
    /// Resting horizontal content inset of a phone filter rail, in CSS pixels.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub filter_rail_inset: Option<f64>,
    /// From the control's bottom edge to a raised keyboard: the control rides it natively.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub keyboard_gap: Option<f64>,
    #[serde(default)]
    pub search_in_header: bool,
    #[serde(default = "default_true")]
    pub visible: bool,
    #[serde(default = "default_true")]
    pub interactive: bool,
    /// Under a web sheet's dim: the controls stay visible and dim with the page.
    #[serde(default)]
    pub dimmed: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub dim_progress: Option<f64>,
    /// How far a `data-native-fade` page has let its controls go, from 0 to 1.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fade: Option<f64>,
    #[serde(default)]
    pub translation: Translation,
    /// Viewport rectangle the controls are masked to (a `data-native-clip` region), if any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub clip: Option<Rect>,
    #[serde(default)]
    pub dark: bool,
    /// Shared order with movements; native never moves a surface back to an older position.
    #[serde(default)]
    pub sequence: u64,
}

#[derive(Clone, Copy, Debug, Default, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum SheetStyle {
    /// Anchored to the control that opened it: a menu on iOS 26, a popover on iPad.
    #[default]
    ActionSheet,
    /// System context menu with icon-bearing actions, anchored to the source control.
    Menu,
    /// Centered, for a confirmation that interrupts.
    Alert,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SheetAction {
    pub id: String,
    pub title: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub symbol: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub image: Option<String>,
    #[serde(default)]
    pub destructive: bool,
    #[serde(default)]
    pub disabled: bool,
    /// The alert's default action, emphasized and bound to Return.
    #[serde(default)]
    pub preferred: bool,
    /// A second line, such as why the action is unavailable.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
    /// Actions with the same group stand together; a menu separates groups.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group: Option<u32>,
}

/// A system alert or action sheet; the system appends the cancel action.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Sheet {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub presentation_id: Option<String>,
    #[serde(default)]
    pub style: SheetStyle,
    pub title: Option<String>,
    pub message: Option<String>,
    pub actions: Vec<SheetAction>,
    pub cancel_title: String,
    /// The opening control's viewport rectangle in CSS pixels.
    pub anchor: Option<Rect>,
    pub gesture_id: Option<u64>,
    /// Corners of the lifted source in CSS pixels, clockwise from the top left.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub preview_radii: Option<[f64; 4]>,
    pub viewport: Rect,
}
impl Sheet {
    fn validate(&self) -> Result<(), String> {
        validate_presentation_id(self.presentation_id.as_deref())?;
        let text = |value: &str| !value.trim().is_empty() && value.chars().count() <= 400;
        let mut ids = std::collections::HashSet::new();
        if self.actions.is_empty()
            || self.actions.len() > 16
            || !text(&self.cancel_title)
            || !self.viewport.valid()
            || self.viewport.width <= 0.0
            || !self.anchor.as_ref().is_none_or(Rect::valid)
            || self.preview_radii.is_some_and(|radii| {
                radii
                    .iter()
                    .any(|radius| !radius.is_finite() || *radius < 0.0)
            })
            || self.gesture_id.is_some_and(|id| {
                id == 0
                    || self.style != SheetStyle::Menu
                    || !self
                        .anchor
                        .as_ref()
                        .is_some_and(|rect| rect.width > 0.0 && rect.height > 0.0)
            })
            || !self.title.as_deref().is_none_or(text)
            || !self
                .message
                .as_deref()
                .is_none_or(|value| value.chars().count() <= 2000)
            || !self.actions.iter().all(|action| {
                !action.id.is_empty()
                    && action.id.len() <= 128
                    && text(&action.title)
                    && action.symbol.as_deref().is_none_or(|symbol| {
                        !symbol.is_empty()
                            && symbol.len() <= 80
                            && symbol.bytes().all(|byte| {
                                byte.is_ascii_alphanumeric() || byte == b'.' || byte == b'-'
                            })
                    })
                    && action.image.as_deref().is_none_or(valid_picker_image)
                    && ids.insert(action.id.as_str())
            })
        {
            return Err("Invalid native sheet".into());
        }
        Ok(())
    }
}

/// A pure translation of an applied surface of the same generation.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Movement {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub presentation_id: Option<String>,
    pub id: String,
    pub generation: u64,
    pub sequence: u64,
    pub frame: Rect,
    pub viewport: Rect,
    #[serde(default)]
    pub translation: Translation,
    /// Viewport rectangle the controls are masked to (a `data-native-clip` region), if any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub clip: Option<Rect>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub dim_progress: Option<f64>,
    /// How far a `data-native-fade` page has let its controls go, from 0 to 1.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub fade: Option<f64>,
}
impl Movement {
    fn validate(&self) -> Result<(), String> {
        validate_presentation_id(self.presentation_id.as_deref())?;
        if self.id.is_empty()
            || self.id.len() > 128
            || !self.frame.valid()
            || !self.viewport.valid()
            || self.viewport.width <= 0.0
            || self.viewport.height <= 0.0
            || ![self.translation.x, self.translation.y]
                .iter()
                .all(|value| value.is_finite() && value.abs() <= 100_000.0)
            || !self.clip.as_ref().is_none_or(Rect::valid)
            || !self
                .dim_progress
                .is_none_or(|value| (0.0..=1.0).contains(&value))
            || !self.fade.is_none_or(|value| (0.0..=1.0).contains(&value))
        {
            return Err("Invalid native navigation movement".into());
        }
        Ok(())
    }
}
fn default_true() -> bool {
    true
}
/// A link to hand to the system share sheet, anchored to the control that asked.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Share {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub presentation_id: Option<String>,
    pub url: String,
    pub title: Option<String>,
    /// The opening control's viewport rectangle in CSS pixels.
    pub anchor: Option<Rect>,
    pub viewport: Rect,
}
impl Share {
    fn validate(&self) -> Result<(), String> {
        validate_presentation_id(self.presentation_id.as_deref())?;
        let web = self.url.starts_with("https://") || self.url.starts_with("http://");
        if !web
            || self.url.len() > 4096
            || self.url.chars().any(char::is_whitespace)
            || !self
                .title
                .as_deref()
                .is_none_or(|title| title.chars().count() <= 400)
            || !self.viewport.valid()
            || self.viewport.width <= 0.0
            || !self.anchor.as_ref().is_none_or(Rect::valid)
        {
            return Err("Invalid share request".into());
        }
        Ok(())
    }
}

/// A date field's value for the system date picker, in the app's locale.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatePick {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub presentation_id: Option<String>,
    /// The field's day, `YYYY-MM-DD`; none opens on today.
    pub value: Option<String>,
    /// The app's BCP 47 locale (`ru`, `en-GB`): month names, order and the first weekday.
    pub locale: String,
    /// The field's name for VoiceOver.
    pub label: Option<String>,
    /// The title of a button that empties the field; none draws no button.
    pub clear_title: Option<String>,
    /// The field's viewport rectangle in CSS pixels.
    pub anchor: Option<Rect>,
    pub viewport: Rect,
}
fn is_day(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && bytes
            .iter()
            .enumerate()
            .all(|(index, byte)| index == 4 || index == 7 || byte.is_ascii_digit())
}
impl DatePick {
    fn validate(&self) -> Result<(), String> {
        validate_presentation_id(self.presentation_id.as_deref())?;
        let short =
            |text: &Option<String>| text.as_deref().is_none_or(|t| t.chars().count() <= 200);
        if !self.value.as_deref().is_none_or(is_day)
            || self.locale.is_empty()
            || self.locale.len() > 64
            || !self
                .locale
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
            || !short(&self.label)
            || !short(&self.clear_title)
            || !self.viewport.valid()
            || self.viewport.width <= 0.0
            || !self.anchor.as_ref().is_none_or(Rect::valid)
        {
            return Err("Invalid date request".into());
        }
        Ok(())
    }
}

impl Rect {
    fn valid(&self) -> bool {
        [self.x, self.y, self.width, self.height]
            .iter()
            .all(|v| v.is_finite() && v.abs() <= 100_000.0)
            && self.width >= 0.0
            && self.height >= 0.0
    }
}
fn validate_presentation_id(id: Option<&str>) -> Result<(), String> {
    if id.is_some_and(|id| {
        id.is_empty()
            || id.len() > 128
            || !id
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
    }) {
        return Err("Invalid native presentation identifier".into());
    }
    Ok(())
}

#[derive(Clone, Debug, Deserialize, Serialize)]
struct PresentationRegion {
    frame: Rect,
    radius: f64,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct PresentationUpdate {
    id: String,
    sequence: u64,
    frame: Rect,
    viewport: Rect,
    radius: f64,
    #[serde(default)]
    regions: Vec<PresentationRegion>,
    #[serde(default)]
    backdrop_opacity: f64,
    sheet: Option<PresentationSheet>,
    content_height: Option<f64>,
    #[serde(default)]
    dark: bool,
    #[serde(default)]
    material: bool,
    #[serde(default)]
    visible: bool,
}
impl PresentationUpdate {
    fn validate(&self) -> Result<(), String> {
        validate_presentation_id(Some(&self.id))?;
        if self.sequence == 0
            || !self.frame.valid()
            || !self.viewport.valid()
            || self.viewport.width <= 0.0
            || self.viewport.height <= 0.0
            || !self.radius.is_finite()
            || !(0.0..=100_000.0).contains(&self.radius)
            || !self.backdrop_opacity.is_finite()
            || !(0.0..=1.0).contains(&self.backdrop_opacity)
            || self
                .content_height
                .is_some_and(|height| !height.is_finite() || !(0.0..=100_000.0).contains(&height))
            || self.regions.len() > 64
            || self.regions.iter().any(|region| {
                !region.frame.valid()
                    || !region.radius.is_finite()
                    || !(0.0..=100_000.0).contains(&region.radius)
            })
        {
            return Err("Invalid native presentation geometry".into());
        }
        Ok(())
    }
}
fn valid_picker_image(value: &str) -> bool {
    if value.len() > 131072 {
        return false;
    }
    let Some(encoded) = value.strip_prefix("data:image/png;base64,") else {
        return false;
    };
    let Ok(data) = base64::engine::general_purpose::STANDARD.decode(encoded) else {
        return false;
    };
    if data.len() < 33 || &data[..16] != b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR" {
        return false;
    }
    let width = u32::from_be_bytes(data[16..20].try_into().unwrap());
    let height = u32::from_be_bytes(data[20..24].try_into().unwrap());
    (1..=256).contains(&width) && (1..=256).contains(&height)
}
impl Navigation {
    fn validate(&self) -> Result<(), String> {
        validate_presentation_id(self.presentation_id.as_deref())?;
        if self.id.is_empty()
            || self.id.len() > 128
            || !self.frame.valid()
            || !self.viewport.valid()
            || ![self.translation.x, self.translation.y]
                .iter()
                .all(|value| value.is_finite() && value.abs() <= 100_000.0)
            || self.viewport.width <= 0.0
            || self.viewport.height <= 0.0
            || !self.clip.as_ref().is_none_or(Rect::valid)
            || !self
                .dim_progress
                .is_none_or(|value| (0.0..=1.0).contains(&value))
            || !self.fade.is_none_or(|value| (0.0..=1.0).contains(&value))
            || !self
                .filter_rail_inset
                .is_none_or(|value| (0.0..=100_000.0).contains(&value))
            || !self
                .keyboard_gap
                .is_none_or(|value| (0.0..=1_000.0).contains(&value))
            || self.items.len() > 32
        {
            return Err("Invalid native navigation geometry or surface ID".into());
        }
        if self.selected_tint.is_some_and(|tint| tint > 0xffffff)
            || self.tint.is_some_and(|tint| tint > 0xffffff)
        {
            return Err("Invalid native tab tint".into());
        }
        if matches!(
            self.presentation,
            Presentation::Search | Presentation::TextInput
        ) && (self.items.len() != 1 || self.items[0].search.is_none())
        {
            return Err("A native input surface requires exactly one text item".into());
        }
        if matches!(self.presentation, Presentation::TextArea)
            && (self.items.len() != 1
                || !self.items[0]
                    .text_area
                    .as_ref()
                    .is_some_and(TextArea::valid))
        {
            return Err("Invalid native text area".into());
        }
        if matches!(self.presentation, Presentation::Header)
            && self.header.as_ref().is_none_or(|h| {
                h.title.len() > 512
                    || h.control_size
                        .is_some_and(|size| !size.is_finite() || !(1.0..=128.0).contains(&size))
                    || h.search_leading_inset.is_some_and(|inset| {
                        !inset.is_finite() || !(0.0..=100_000.0).contains(&inset)
                    })
                    || h.subtitle.as_ref().is_some_and(|s| s.len() > 512)
                    || h.subtitle_symbol.as_ref().is_some_and(|s| s.len() > 128)
                    || h.title_action_id
                        .as_ref()
                        .is_some_and(|s| s.is_empty() || s.len() > 128)
                    || h.title_accessibility_label
                        .as_ref()
                        .is_some_and(|s| s.len() > 512)
            })
        {
            return Err("Invalid native header".into());
        }
        let mut ids = std::collections::HashSet::new();
        for item in &self.items {
            if let Some(search) = &item.search {
                if search.value.len() > 16384
                    || search.placeholder.as_ref().is_some_and(|v| v.len() > 512)
                    || search
                        .max_length
                        .is_some_and(|length| !(1..=4096).contains(&length))
                {
                    return Err("Invalid native search".into());
                }
            }
            if let Some(picker) = &item.picker {
                let mut option_ids = std::collections::HashSet::new();
                if picker.title.len() > 512
                    || picker.items.len() > 5000
                    || picker.query.as_ref().is_some_and(|v| v.len() > 16384)
                    || picker
                        .search_placeholder
                        .as_ref()
                        .is_some_and(|v| v.len() > 512)
                    || picker.empty_text.as_ref().is_some_and(|v| v.len() > 512)
                    || picker.items.iter().any(|option| {
                        option.id.is_empty()
                            || option.id.len() > 256
                            || option.title.len() > 2048
                            || option.group.as_ref().is_some_and(|v| v.len() > 512)
                            || option
                                .image
                                .as_ref()
                                .is_some_and(|v| !valid_picker_image(v))
                            || !option_ids.insert(&option.id)
                    })
                {
                    return Err("Invalid native picker".into());
                }
            }
            if item.id.is_empty()
                || item.id.len() > 128
                || item.title.len() > 512
                || item
                    .glass_group
                    .as_ref()
                    .is_some_and(|group| group.is_empty() || group.len() > 128)
                || item
                    .badge_text
                    .as_ref()
                    .is_some_and(|text| text.len() > 128)
                || item.tooltip.as_ref().is_some_and(|text| text.len() > 512)
                || item.symbol.len() > 128
                || item
                    .animation_key
                    .as_ref()
                    .is_some_and(|key| key.is_empty() || key.len() > 128)
                || item
                    .animation
                    .as_ref()
                    .is_some_and(|animation| !animation.valid())
                || item.indicators.len() > 2
                || (item.indicators.len() == 2 && item.indicators[0] == item.indicators[1])
                || item
                    .image
                    .as_ref()
                    .is_some_and(|image| !valid_picker_image(image))
                || item
                    .icon_size
                    .is_some_and(|size| !size.is_finite() || !(1.0..=128.0).contains(&size))
                || !item.frame.valid()
                || item
                    .font_size
                    .is_some_and(|size| !size.is_finite() || !(1.0..=128.0).contains(&size))
                || item
                    .font_weight
                    .is_some_and(|weight| !(100..=900).contains(&weight))
                || !ids.insert(&item.id)
            {
                return Err("Invalid or duplicate native navigation item".into());
            }
        }
        if self
            .selected_id
            .as_ref()
            .is_some_and(|id| !ids.contains(id))
        {
            return Err("Selected item does not belong to this surface".into());
        }
        Ok(())
    }
}

#[cfg(any(target_os = "macos", target_os = "ios"))]
mod apple;

#[tauri::command]
async fn capabilities<R: Runtime>(webview: Webview<R>) -> Result<serde_json::Value, String> {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(webview, "capabilities", serde_json::Value::Null).await
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Ok(
            serde_json::json!({"available": false, "liquidGlass": false, "platform": std::env::consts::OS, "engine": "unsupported"}),
        )
    }
}

/// Presents a system sheet and resolves with the chosen action ID, or none when cancelled.
#[tauri::command]
async fn present_sheet<R: Runtime>(
    webview: Webview<R>,
    sheet: Sheet,
) -> Result<Option<String>, String> {
    sheet.validate()?;
    #[cfg(target_os = "ios")]
    {
        apple::present_sheet(
            webview,
            serde_json::to_value(sheet).map_err(|e| e.to_string())?,
        )
        .await
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = webview;
        Err("Native sheets are supported only on iOS".into())
    }
}

/// Offers a link to the system share sheet (UIActivityViewController on iOS, the sharing service
/// picker on macOS) and resolves with `shared` or `cancelled`.
#[tauri::command]
async fn share<R: Runtime>(webview: Webview<R>, share: Share) -> Result<String, String> {
    share.validate()?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::share(
            webview,
            serde_json::to_value(share).map_err(|e| e.to_string())?,
        )
        .await
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("Native sharing is supported only on macOS and iOS".into())
    }
}

/// Which page to capture: a native presentation's, or the calling webview's own.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Capture {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub presentation_id: Option<String>,
}

/// Resolves with a JPEG (base64) of what the app's own page shows now. Nothing outside the page
/// is in it: no other app, no system bar, no native control over the page.
#[tauri::command]
async fn capture<R: Runtime>(webview: Webview<R>, capture: Capture) -> Result<String, String> {
    validate_presentation_id(capture.presentation_id.as_deref())?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::capture(
            webview,
            serde_json::to_value(capture).map_err(|e| e.to_string())?,
        )
        .await
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("Page capture is supported only on macOS and iOS".into())
    }
}

/// Shows the system date picker (an inline UIDatePicker in a popover on iOS, a calendar
/// NSDatePicker in a popover on macOS) in the app's locale and resolves with the chosen
/// `YYYY-MM-DD`, `cleared` or `cancelled`.
#[tauri::command]
async fn pick_date<R: Runtime>(webview: Webview<R>, date: DatePick) -> Result<String, String> {
    date.validate()?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::pick_date(
            webview,
            serde_json::to_value(date).map_err(|e| e.to_string())?,
        )
        .await
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("The native date picker is supported only on macOS and iOS".into())
    }
}

/// Disarms a touch that ended before UIKit claimed its context menu.
#[tauri::command]
async fn cancel_menu_gesture<R: Runtime>(
    webview: Webview<R>,
    id: u64,
    presentation_id: Option<String>,
) -> Result<(), String> {
    validate_presentation_id(presentation_id.as_deref())?;
    #[cfg(target_os = "ios")]
    {
        apple::call(
            webview,
            "cancelMenuGesture",
            serde_json::json!({"id": id, "presentationId": presentation_id}),
        )
        .await?;
    }
    #[cfg(not(target_os = "ios"))]
    let _ = (webview, id, presentation_id);
    Ok(())
}

async fn presentation_operation<R: Runtime>(
    webview: Webview<R>,
    operation: &str,
    id: String,
) -> Result<(), String> {
    validate_presentation_id(Some(&id))?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(webview, operation, serde_json::json!({"id": id}))
            .await
            .map(|_| ())
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = (webview, operation);
        Err("Native presentations are not supported on this platform".into())
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct PresentationSheet {
    mode: String,
    expandable: bool,
    dismissible: bool,
    #[serde(default)]
    controlled: bool,
    /// Over the whole screen, sheets included, with no system transition (the media viewer).
    #[serde(default)]
    full_screen: bool,
}

#[tauri::command]
async fn prepare_presentation<R: Runtime>(
    webview: Webview<R>,
    id: String,
    sheet: Option<PresentationSheet>,
) -> Result<(), String> {
    validate_presentation_id(Some(&id))?;
    if sheet
        .as_ref()
        .is_some_and(|s| s.mode != "compact" && s.mode != "large")
    {
        return Err("Invalid native sheet mode".into());
    }
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(
            webview,
            "preparePresentation",
            serde_json::json!({"id": id, "sheet": sheet}),
        )
        .await
        .map(|_| ())
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = (webview, sheet);
        Err("Native presentations are not supported on this platform".into())
    }
}

#[tauri::command]
async fn show_presentation<R: Runtime>(webview: Webview<R>, id: String) -> Result<(), String> {
    presentation_operation(webview, "showPresentation", id).await
}

#[tauri::command]
async fn close_presentation<R: Runtime>(webview: Webview<R>, id: String) -> Result<(), String> {
    presentation_operation(webview, "closePresentation", id).await
}

/// Where a presentation's page is in the window (iOS), so a page can map a point in another
/// presentation onto its own: the media viewer flying out of a thumbnail inside a sheet.
#[tauri::command]
async fn frame_presentation<R: Runtime>(
    webview: Webview<R>,
    id: String,
) -> Result<serde_json::Value, String> {
    validate_presentation_id(Some(&id))?;
    #[cfg(target_os = "ios")]
    {
        apple::call(webview, "framePresentation", serde_json::json!({"id": id})).await
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = webview;
        Err("Presentation frames are only reported on iOS".into())
    }
}

#[tauri::command]
async fn update_presentation<R: Runtime>(
    webview: Webview<R>,
    id: String,
    sequence: u64,
    frame: Rect,
    viewport: Rect,
    radius: f64,
    dark: Option<bool>,
    material: Option<bool>,
    visible: Option<bool>,
    regions: Option<Vec<PresentationRegion>>,
    backdrop_opacity: Option<f64>,
    sheet: Option<PresentationSheet>,
    content_height: Option<f64>,
) -> Result<(), String> {
    let update = PresentationUpdate {
        id,
        sequence,
        frame,
        viewport,
        radius,
        regions: regions.unwrap_or_default(),
        backdrop_opacity: backdrop_opacity.unwrap_or_default(),
        sheet,
        content_height,
        dark: dark.unwrap_or_default(),
        material: material.unwrap_or_default(),
        visible: visible.unwrap_or_default(),
    };
    update.validate()?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(
            webview,
            "updatePresentation",
            serde_json::to_value(update).map_err(|error| error.to_string())?,
        )
        .await
        .map(|_| ())
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("Native presentations are not supported on this platform".into())
    }
}

/// A packed 24-bit sRGB colour, or none.
fn validate_tint(light: Option<u32>, dark: Option<u32>) -> Result<(), String> {
    if light.is_some_and(|tint| tint > 0xffffff) || dark.is_some_and(|tint| tint > 0xffffff) {
        return Err("Invalid native tint".into());
    }
    Ok(())
}

/// The app accent of every window: native controls, and on iOS the window tint that system
/// sheets, pickers, menus, alerts and the caret inherit. `dark` is the dark-appearance colour.
#[tauri::command]
async fn set_tint<R: Runtime>(
    webview: Webview<R>,
    light: Option<u32>,
    dark: Option<u32>,
) -> Result<(), String> {
    validate_tint(light, dark)?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(
            webview,
            "tint",
            serde_json::json!({"light": light, "dark": dark}),
        )
        .await
        .map(|_| ())
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Ok(())
    }
}

#[tauri::command]
async fn set_navigation<R: Runtime>(
    webview: Webview<R>,
    navigation: Navigation,
) -> Result<serde_json::Value, String> {
    navigation.validate()?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(
            webview,
            "set",
            serde_json::to_value(navigation).map_err(|e| e.to_string())?,
        )
        .await
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("Native glass is not supported on this platform".into())
    }
}

/// Synchronous on purpose: Tauri runs it in IPC order, so consecutive frames reach native in order
/// without waiting for a response. It carries geometry only, so it skips artwork validation.
#[tauri::command]
fn move_navigation<R: Runtime>(webview: Webview<R>, movement: Movement) -> Result<(), String> {
    movement.validate()?;
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::move_surface(
            &webview,
            serde_json::to_value(movement).map_err(|e| e.to_string())?,
        )
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("Native glass is not supported on this platform".into())
    }
}

/// Synchronous for the same reason as a movement: positions follow the finger in order.
#[tauri::command]
fn position_segments<R: Runtime>(
    webview: Webview<R>,
    surface_id: String,
    position: Option<f64>,
) -> Result<(), String> {
    if surface_id.is_empty()
        || surface_id.len() > 128
        || !position.is_none_or(|value| (-1.0..=64.0).contains(&value))
    {
        return Err("Invalid native segment position".into());
    }
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::move_surface(
            &webview,
            serde_json::json!({"id": surface_id, "segmentPosition": position}),
        )
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("Native glass is not supported on this platform".into())
    }
}

#[tauri::command]
async fn focus_element<R: Runtime>(
    webview: Webview<R>,
    id: String,
    presentation_id: Option<String>,
) -> Result<(), String> {
    validate_presentation_id(presentation_id.as_deref())?;
    if id.is_empty() || id.len() > 256 {
        return Err("Invalid DOM focus target".into());
    }
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(
            webview,
            "focus",
            serde_json::json!({"id": id, "presentationId": presentation_id}),
        )
        .await
        .map(|_| ())
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        if presentation_id.is_some() {
            return Err("Native presentations are not supported on this platform".into());
        }
        let encoded = serde_json::to_string(&id).map_err(|error| error.to_string())?;
        webview
            .eval(&format!("document.getElementById({encoded})?.focus()"))
            .map_err(|error| error.to_string())
    }
}

#[tauri::command]
async fn remove_navigation<R: Runtime>(webview: Webview<R>, id: String) -> Result<(), String> {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(webview, "remove", serde_json::json!({"id": id}))
            .await
            .map(|_| ())
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = (webview, id);
        Ok(())
    }
}

#[tauri::command]
async fn focus_navigation_item<R: Runtime>(
    webview: Webview<R>,
    surface_id: String,
    item_id: String,
) -> Result<(), String> {
    if surface_id.is_empty() || surface_id.len() > 128 || item_id.is_empty() || item_id.len() > 128
    {
        return Err("Invalid native focus target".into());
    }
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(
            webview,
            "focusControl",
            serde_json::json!({"id": surface_id, "itemId": item_id}),
        )
        .await
        .map(|_| ())
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("Native controls are not supported on this platform".into())
    }
}

#[tauri::command]
async fn open_picker<R: Runtime>(
    webview: Webview<R>,
    surface_id: String,
    item_id: String,
) -> Result<(), String> {
    if surface_id.is_empty() || surface_id.len() > 128 || item_id.is_empty() || item_id.len() > 128
    {
        return Err("Invalid native picker target".into());
    }
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        apple::call(
            webview,
            "openPicker",
            serde_json::json!({"id": surface_id, "itemId": item_id}),
        )
        .await
        .map(|_| ())
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = webview;
        Err("Native pickers are not supported on this platform".into())
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("native-glass")
        .setup(|app, _api| {
            #[cfg(any(target_os = "macos", target_os = "ios"))]
            app.manage(apple::NavigationState::<R>::default());
            Ok(())
        })
        .on_event(|app, event| {
            #[cfg(any(target_os = "macos", target_os = "ios"))]
            match event {
                tauri::RunEvent::WindowEvent {
                    label,
                    event: tauri::WindowEvent::Destroyed,
                    ..
                } => {
                    app.state::<apple::NavigationState<R>>().clear_window(label);
                }
                tauri::RunEvent::Exit => app.state::<apple::NavigationState<R>>().clear(),
                _ => {}
            }
            #[cfg(not(any(target_os = "macos", target_os = "ios")))]
            let _ = (app, event);
        })
        .invoke_handler(tauri::generate_handler![
            capabilities,
            set_tint,
            set_navigation,
            move_navigation,
            position_segments,
            focus_element,
            focus_navigation_item,
            open_picker,
            present_sheet,
            share,
            capture,
            pick_date,
            cancel_menu_gesture,
            prepare_presentation,
            show_presentation,
            update_presentation,
            close_presentation,
            frame_presentation,
            remove_navigation
        ])
        .on_webview_ready(|webview| {
            // The launch screen stays until the page paints; the window under it follows the
            // appearance from the start.
            #[cfg(target_os = "ios")]
            let _ = webview.with_webview(|view| unsafe {
                apple::native_glass_paint_canvas(view.inner());
                apple::native_glass_cover_launch(view.inner());
            });
            #[cfg(not(target_os = "ios"))]
            let _ = webview;
        })
        .on_page_load(|webview, payload| {
            #[cfg(any(target_os = "macos", target_os = "ios"))]
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Started) {
                webview
                    .state::<apple::NavigationState<R>>()
                    .clear_view(webview.label());
                let _ =
                    webview.with_webview(|view| unsafe { apple::native_glass_reset(view.inner()) });
                // The window behind the page is the launch screen's colour in both appearances,
                // not tauri.conf.json's one static backgroundColor.
                #[cfg(target_os = "ios")]
                let _ = webview
                    .with_webview(|view| unsafe { apple::native_glass_paint_canvas(view.inner()) });
            }
            #[cfg(target_os = "ios")]
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                let _ = webview.with_webview(|view| unsafe {
                    apple::native_glass_paint_canvas(view.inner());
                    apple::native_glass_install_status_bar_scroll(view.inner());
                    apple::native_glass_uncover_launch(view.inner());
                });
            }
            #[cfg(not(any(target_os = "macos", target_os = "ios")))]
            let _ = (webview, payload);
        })
        .build()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn share_request(url: &str) -> Share {
        Share {
            presentation_id: None,
            url: url.to_owned(),
            title: Some("Invoice 3".to_owned()),
            anchor: Some(Rect {
                x: 10.0,
                y: 20.0,
                width: 30.0,
                height: 40.0,
            }),
            viewport: Rect {
                x: 0.0,
                y: 0.0,
                width: 390.0,
                height: 844.0,
            },
        }
    }

    fn date_request(value: Option<&str>, locale: &str) -> DatePick {
        DatePick {
            presentation_id: None,
            value: value.map(str::to_owned),
            locale: locale.to_owned(),
            label: Some("Due date".to_owned()),
            clear_title: Some("Clear".to_owned()),
            anchor: Some(Rect {
                x: 10.0,
                y: 20.0,
                width: 200.0,
                height: 40.0,
            }),
            viewport: Rect {
                x: 0.0,
                y: 0.0,
                width: 390.0,
                height: 844.0,
            },
        }
    }

    #[test]
    fn picks_a_day_in_a_locale() {
        assert!(date_request(Some("2026-12-01"), "ru").validate().is_ok());
        assert!(date_request(None, "en-GB").validate().is_ok());
        assert!(date_request(Some("2026-12-1"), "ru").validate().is_err());
        assert!(date_request(Some("2026-12-01T00:00"), "ru")
            .validate()
            .is_err());
        assert!(date_request(Some("01.12.2026"), "ru").validate().is_err());
        assert!(date_request(None, "").validate().is_err());
        assert!(date_request(None, "ru'); alert(1").validate().is_err());
        let mut long_label = date_request(None, "ru");
        long_label.label = Some("x".repeat(201));
        assert!(long_label.validate().is_err());
        let mut no_viewport = date_request(None, "ru");
        no_viewport.viewport.width = 0.0;
        assert!(no_viewport.validate().is_err());
    }

    #[test]
    fn shares_only_web_links() {
        assert!(share_request("https://kvitno.ru/i/3").validate().is_ok());
        assert!(share_request("http://localhost:5173/i/3")
            .validate()
            .is_ok());
        assert!(share_request("javascript:alert(1)").validate().is_err());
        assert!(share_request("file:///etc/passwd").validate().is_err());
        assert!(share_request("https://kvitno.ru/a b").validate().is_err());
        let mut long_title = share_request("https://kvitno.ru/i/3");
        long_title.title = Some("x".repeat(401));
        assert!(long_title.validate().is_err());
        let mut no_viewport = share_request("https://kvitno.ru/i/3");
        no_viewport.viewport.width = 0.0;
        assert!(no_viewport.validate().is_err());
    }

    #[test]
    fn validates_presentation_identifiers_and_routing() {
        assert!(validate_presentation_id(None).is_ok());
        assert!(validate_presentation_id(Some("presentation-1_a")).is_ok());
        for invalid in [
            "",
            "foreign/path",
            "space id",
            "a.b",
            "не-id",
            &"a".repeat(129),
        ] {
            assert!(validate_presentation_id(Some(invalid)).is_err());
            let mut value = navigation();
            value.presentation_id = Some(invalid.into());
            assert!(value.validate().is_err());
        }
        let mut value = navigation();
        value.presentation_id = Some("presentation-1".into());
        assert!(value.validate().is_ok());
        let encoded = serde_json::to_value(value).unwrap();
        assert_eq!(encoded["presentationId"], "presentation-1");
        let mut movement: Movement = serde_json::from_value(encoded).unwrap();
        assert!(movement.validate().is_ok());
        assert_eq!(
            serde_json::to_value(&movement).unwrap()["presentationId"],
            "presentation-1"
        );
        movement.presentation_id = Some("invalid/id".into());
        assert!(movement.validate().is_err());
    }

    #[test]
    fn rejects_untrusted_presentation_geometry() {
        let update = || -> PresentationUpdate {
            serde_json::from_value(serde_json::json!({
                "id": "presentation-1",
                "sequence": 1,
                "frame": {"x": -20, "y": 40, "width": 390, "height": 600},
                "viewport": {"x": 0, "y": 0, "width": 390, "height": 844},
                "radius": 24
            }))
            .unwrap()
        };
        assert!(update().validate().is_ok());
        for invalid in [f64::NAN, f64::INFINITY, -1.0, 100_001.0] {
            let mut value = update();
            value.radius = invalid;
            assert!(value.validate().is_err());
            let mut value = update();
            value.frame.width = invalid;
            assert!(value.validate().is_err());
        }
        let mut value = update();
        value.viewport.height = 0.0;
        assert!(value.validate().is_err());
        value = update();
        value.viewport.x = f64::INFINITY;
        assert!(value.validate().is_err());
        value = update();
        value.id = "invalid/id".into();
        assert!(value.validate().is_err());
        value = update();
        value.sequence = 0;
        assert!(value.validate().is_err());
        assert_eq!(update().backdrop_opacity, 0.0);
        for invalid in [f64::NAN, f64::INFINITY, -0.1, 1.1] {
            let mut value = update();
            value.backdrop_opacity = invalid;
            assert!(value.validate().is_err());
        }
        assert!(update().regions.is_empty());
        let region = PresentationRegion {
            frame: Rect {
                x: -10.0,
                y: 4.0,
                width: 120.0,
                height: 40.0,
            },
            radius: 12.0,
        };
        value = update();
        value.regions = vec![region.clone(); 64];
        assert!(value.validate().is_ok());
        let encoded = serde_json::to_value(&value).unwrap();
        assert_eq!(encoded["regions"][0]["frame"]["x"], -10.0);
        assert_eq!(encoded["regions"][0]["radius"], 12.0);
        value.regions.push(region.clone());
        assert!(value.validate().is_err());
        for invalid in [f64::NAN, f64::INFINITY, -1.0, 100_001.0] {
            value = update();
            value.regions = vec![region.clone()];
            value.regions[0].radius = invalid;
            assert!(value.validate().is_err());
            value.regions[0] = region.clone();
            value.regions[0].frame.width = invalid;
            assert!(value.validate().is_err());
        }
    }

    #[test]
    fn validates_movement_geometry() {
        // JSON has no infinity, so untrusted values are written after decoding a finite payload.
        let movement = |translation: f64| -> Movement {
            let mut movement: Movement = serde_json::from_value(serde_json::json!({
                "id": "tabs",
                "generation": 2,
                "sequence": 9,
                "frame": {"x": 0, "y": 700, "width": 390, "height": 64},
                "viewport": {"x": 0, "y": 0, "width": 390, "height": 844},
                "translation": {"x": 0, "y": 0}
            }))
            .unwrap();
            movement.translation.x = translation;
            movement
        };
        assert!(movement(288.0).validate().is_ok());
        assert!(movement(f64::INFINITY).validate().is_err());
        assert!(movement(1_000_000.0).validate().is_err());
        let mut empty = movement(0.0);
        empty.viewport.width = 0.0;
        assert!(empty.validate().is_err());
        let mut clipped = movement(0.0);
        clipped.clip = Some(Rect {
            x: 0.0,
            y: 0.0,
            width: 0.0,
            height: 844.0,
        });
        assert!(clipped.validate().is_ok());
        clipped.clip = Some(Rect {
            x: 0.0,
            y: 0.0,
            width: f64::NAN,
            height: 844.0,
        });
        assert!(clipped.validate().is_err());
    }

    #[test]
    fn validates_bounded_sheets() {
        let sheet = || -> Sheet {
            serde_json::from_value(serde_json::json!({
                "title": null,
                "message": null,
                "actions": [{"id": "rename", "title": "Rename"}, {"id": "delete", "title": "Delete", "destructive": true}],
                "cancelTitle": "Cancel",
                "anchor": {"x": 340, "y": 180, "width": 32, "height": 32},
                "viewport": {"x": 0, "y": 0, "width": 402, "height": 874}
            }))
            .unwrap()
        };
        assert!(sheet().validate().is_ok());
        assert_eq!(sheet().style, SheetStyle::ActionSheet);
        let mut presented = sheet();
        presented.presentation_id = Some("presentation-1".into());
        assert!(presented.validate().is_ok());
        assert_eq!(
            serde_json::to_value(&presented).unwrap()["presentationId"],
            "presentation-1"
        );
        presented.presentation_id = Some("invalid/id".into());
        assert!(presented.validate().is_err());
        let mut empty = sheet();
        empty.actions.clear();
        assert!(empty.validate().is_err());
        let mut duplicate = sheet();
        duplicate.actions[1].id = "rename".into();
        assert!(duplicate.validate().is_err());
        let mut blank = sheet();
        blank.cancel_title = " ".into();
        assert!(blank.validate().is_err());
        let mut menu = sheet();
        menu.style = SheetStyle::Menu;
        menu.actions[0].symbol = Some("square.and.pencil".into());
        assert!(menu.validate().is_ok());
        let image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==";
        let mut payload = serde_json::to_value(&menu).unwrap();
        payload["actions"][0]["image"] = serde_json::json!(image);
        let mut decoded = serde_json::from_value::<Sheet>(payload).unwrap();
        assert!(decoded.validate().is_ok());
        assert_eq!(
            serde_json::to_value(&decoded).unwrap()["actions"][0]["image"],
            image
        );
        decoded.actions[0].image = Some("https://example.com/icon.png".into());
        assert!(decoded.validate().is_err());
        menu.actions[0].symbol = Some("invalid/symbol".into());
        assert!(menu.validate().is_err());
    }

    #[test]
    fn validates_bounded_icon_animation() {
        let png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==";
        let mut animation = IconAnimation {
            frames: vec![png.into(), png.into()],
            duration: 0.45,
        };
        assert!(animation.valid());
        animation.duration = f64::NAN;
        assert!(!animation.valid());
        animation.duration = 0.45;
        animation.frames = vec![png.into(); 25];
        assert!(!animation.valid());
        animation.frames = vec!["https://example.com/icon.png".into(); 2];
        assert!(!animation.valid());
    }

    #[test]
    fn validates_bounded_local_picker_png() {
        let png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGPQmPHhPy0xw6gFoxaMWjBqwagFoxaMWjBqwdCwAADBJgobHEun6gAAAABJRU5ErkJggg==";
        assert!(valid_picker_image(png));
        assert!(!valid_picker_image("https://example.com/avatar.png"));
        assert!(!valid_picker_image("data:image/png;base64,invalid"));
        assert!(!valid_picker_image(&format!(
            "data:image/png;base64,{}",
            "A".repeat(131072)
        )));
        let mut data = base64::engine::general_purpose::STANDARD
            .decode(png.split(',').nth(1).unwrap())
            .unwrap();
        data[16..20].copy_from_slice(&257_u32.to_be_bytes());
        assert!(!valid_picker_image(&format!(
            "data:image/png;base64,{}",
            base64::engine::general_purpose::STANDARD.encode(data)
        )));
    }

    #[test]
    fn round_trips_picker_with_choices_and_a_toggle() {
        let mut payload = serde_json::to_value(navigation()).unwrap();
        payload["items"][0]["picker"] = serde_json::json!({
            "title": "PR author",
            "multiple": true,
            "items": [
                {"id": "author", "title": "@alex", "selectionMode": "multiple"},
                {"id": "mine", "title": "Assigned to me", "selectionMode": "toggle",
                 "selected": true, "separatorBefore": true}
            ]
        });
        let value: Navigation = serde_json::from_value(payload).unwrap();
        assert!(value.validate().is_ok());
        let encoded = serde_json::to_value(value).unwrap();
        let options = encoded["items"][0]["picker"]["items"].as_array().unwrap();
        assert_eq!(options[0]["selectionMode"], "multiple");
        assert_eq!(options[1]["selectionMode"], "toggle");
        assert_eq!(options[1]["selected"], true);
        assert_eq!(options[1]["separatorBefore"], true);
    }

    #[test]
    fn preserves_picker_destructive_boolean() {
        let mut item = serde_json::json!({"id":"a", "title":"Delete", "destructive":true});
        let decoded = serde_json::from_value::<PickerItem>(item.clone()).unwrap();
        assert!(decoded.destructive);
        assert_eq!(serde_json::to_value(decoded).unwrap()["destructive"], true);
        item["destructive"] = serde_json::json!("true");
        assert!(serde_json::from_value::<PickerItem>(item).is_err());
    }

    #[test]
    fn validates_picker_separator_boolean() {
        let mut item = serde_json::json!({"id":"a", "title":"Action"});
        assert!(
            !serde_json::from_value::<PickerItem>(item.clone())
                .unwrap()
                .separator_before
        );
        item["separatorBefore"] = serde_json::json!(true);
        assert!(
            serde_json::from_value::<PickerItem>(item.clone())
                .unwrap()
                .separator_before
        );
        item["separatorBefore"] = serde_json::json!("true");
        assert!(serde_json::from_value::<PickerItem>(item).is_err());
    }

    #[test]
    fn validates_picker_image_template_boolean() {
        let mut item = serde_json::json!({"id":"a", "title":"Action"});
        assert!(
            !serde_json::from_value::<PickerItem>(item.clone())
                .unwrap()
                .image_template
        );
        item["imageTemplate"] = serde_json::json!(true);
        assert!(
            serde_json::from_value::<PickerItem>(item.clone())
                .unwrap()
                .image_template
        );
        item["imageTemplate"] = serde_json::json!("true");
        assert!(serde_json::from_value::<PickerItem>(item).is_err());
    }

    #[test]
    fn validates_control_indicators() {
        let mut value = navigation();
        value.items[0].indicators = vec![Indicator::Attention, Indicator::Accent];
        assert!(value.validate().is_ok());
        value.items[0].indicators = vec![Indicator::Attention, Indicator::Attention];
        assert!(value.validate().is_err());
        value.items[0].indicators.push(Indicator::Accent);
        assert!(value.validate().is_err());
        assert!(serde_json::from_value::<Indicator>(serde_json::json!("unknown")).is_err());
    }

    fn navigation() -> Navigation {
        serde_json::from_value(serde_json::json!({
            "id": "navigation", "frame": {"x": 16, "y": 24, "width": 400, "height": 60},
            "viewport": {"x": 0, "y": 0, "width": 800, "height": 600},
            "items": [{"id": "home", "title": "Home", "symbol": "house", "frame": {"x": 0, "y": 0, "width": 80, "height": 60}}]
        })).unwrap()
    }

    #[test]
    fn header_serialization_omits_absent_optional_strings() {
        let mut value = navigation();
        value.presentation = Presentation::Header;
        value.header = Some(serde_json::from_value(serde_json::json!({"title":"Board"})).unwrap());
        assert!(value.validate().is_ok());
        for invalid in [0.0, 129.0, f64::NAN] {
            value.header.as_mut().unwrap().control_size = Some(invalid);
            assert!(value.validate().is_err());
        }
        value.header.as_mut().unwrap().control_size = Some(48.0);
        for invalid in [-1.0, 100_001.0, f64::NAN] {
            value.header.as_mut().unwrap().search_leading_inset = Some(invalid);
            assert!(value.validate().is_err());
        }
        value.header.as_mut().unwrap().search_leading_inset = Some(58.0);
        assert!(value.validate().is_ok());
        let encoded = serde_json::to_value(value).unwrap();
        assert_eq!(encoded["header"]["controlSize"], 48.0);
        assert_eq!(encoded["header"]["searchLeadingInset"], 58.0);
        assert_eq!(encoded["header"]["title"], "Board");
        assert!(encoded["header"].get("subtitle").is_none());
        assert!(encoded["header"].get("subtitleSymbol").is_none());
        assert!(encoded["header"].get("titleActionId").is_none());
        assert!(encoded["header"].get("motion").is_none());
    }

    #[test]
    fn header_carries_the_way_its_title_arrives() {
        let header: Header =
            serde_json::from_value(serde_json::json!({"title":"Contacts","motion":"push"}))
                .unwrap();
        assert_eq!(header.motion, Some(HeaderMotion::Push));
        assert_eq!(serde_json::to_value(&header).unwrap()["motion"], "push");
        assert!(
            serde_json::from_value::<Header>(serde_json::json!({"title":"A","motion":"fly"}))
                .is_err()
        );
    }

    #[test]
    fn validates_window_tint() {
        assert!(validate_tint(None, None).is_ok());
        assert!(validate_tint(Some(0x2f6fed), Some(0xffffff)).is_ok());
        assert!(validate_tint(Some(0x1000000), None).is_err());
        assert!(validate_tint(Some(0x2f6fed), Some(0x1000000)).is_err());
    }

    #[test]
    fn validates_and_forwards_app_tint() {
        let mut value = navigation();
        assert!(serde_json::to_value(&value).unwrap().get("tint").is_none());
        value.tint = Some(0x2f6fed);
        assert!(value.validate().is_ok());
        assert_eq!(serde_json::to_value(&value).unwrap()["tint"], 0x2f6fed);
        value.tint = Some(0x1000000);
        assert!(value.validate().is_err());
    }

    #[test]
    fn accepts_unselected_navigation_and_serializes_absent_selection() {
        let value = navigation();
        assert!(value.validate().is_ok());
        assert!(serde_json::to_value(value).unwrap()["selectedId"].is_null());
    }

    #[test]
    fn validates_noninteractive_translated_surfaces() {
        let mut value = navigation();
        assert!(value.interactive);
        assert_eq!(value.translation.x, 0.0);
        value.interactive = false;
        value.translation.x = 320.0;
        assert!(value.validate().is_ok());
        assert_eq!(serde_json::to_value(&value).unwrap()["interactive"], false);
        value.translation.y = f64::NAN;
        assert!(value.validate().is_err());
        value.translation.y = 100_001.0;
        assert!(value.validate().is_err());
    }

    #[test]
    fn validates_optional_minimized_boolean() {
        let mut value = serde_json::to_value(navigation()).unwrap();
        value.as_object_mut().unwrap().remove("minimized");
        assert!(
            !serde_json::from_value::<Navigation>(value.clone())
                .unwrap()
                .minimized
        );
        value["minimized"] = serde_json::json!(true);
        assert!(
            serde_json::from_value::<Navigation>(value.clone())
                .unwrap()
                .minimized
        );
        for invalid in [
            serde_json::json!("true"),
            serde_json::json!(1),
            serde_json::Value::Null,
        ] {
            value["minimized"] = invalid;
            assert!(serde_json::from_value::<Navigation>(value.clone()).is_err());
        }
    }

    #[test]
    fn rejects_untrusted_geometry_before_native_dispatch() {
        for invalid in [f64::NAN, f64::INFINITY, -1.0, 100_001.0] {
            let mut value = navigation();
            value.items[0].frame.width = invalid;
            assert!(value.validate().is_err());
        }
        let mut value = navigation();
        value.viewport.height = 0.0;
        assert!(value.validate().is_err());
    }

    #[test]
    fn rejects_invalid_native_font_metrics() {
        for invalid in [f64::NAN, f64::INFINITY, 0.0, -1.0, 129.0] {
            let mut value = navigation();
            value.items[0].font_size = Some(invalid);
            assert!(value.validate().is_err());
        }
        let mut value = navigation();
        value.items[0].font_size = Some(14.0);
        assert!(value.validate().is_ok());
        for invalid in [0, 99, 901, u16::MAX] {
            value.items[0].font_weight = Some(invalid);
            assert!(value.validate().is_err());
        }
        value.items[0].font_weight = Some(500);
        assert!(value.validate().is_ok());
    }

    #[test]
    fn rejects_ambiguous_or_foreign_navigation_actions() {
        let mut value = navigation();
        value.selected_id = Some("foreign".to_owned());
        assert!(value.validate().is_err());
        value.selected_id = None;
        value.items.push(value.items[0].clone());
        assert!(value.validate().is_err());
    }

    #[test]
    fn validates_native_picker_ids_and_text_bounds() {
        let mut value = navigation();
        value.items[0].picker = Some(serde_json::from_value(serde_json::json!({
            "title":"People", "multiple":true, "searchable":true,
            "items":[{"id":"a", "title":"Alice", "selected":true}, {"id":"b", "title":"Bob", "disabled":true}]
        })).unwrap());
        assert!(value.validate().is_ok());
        value.items[0].picker.as_mut().unwrap().items[1].id = "a".into();
        assert!(value.validate().is_err());
        value.items[0].picker.as_mut().unwrap().items[1].id = "b".into();
        value.items[0].picker.as_mut().unwrap().query = Some("x".repeat(16385));
        assert!(value.validate().is_err());
    }

    #[test]
    fn validates_a_native_text_area() {
        let mut value = navigation();
        value.presentation = Presentation::TextArea;
        value.keyboard_gap = Some(8.0);
        assert!(value.validate().is_err());
        value.items[0].text_area = serde_json::from_value(serde_json::json!({
            "value": "Hello", "revision": 3, "minHeight": 40, "maxHeight": 220,
            "accessorySymbol": "mic", "ghost": {"text": " world", "at": 5}
        }))
        .unwrap();
        assert!(value.validate().is_ok());
        let encoded = serde_json::to_value(&value).unwrap();
        assert_eq!(encoded["presentation"], "textArea");
        assert_eq!(encoded["items"][0]["textArea"]["ghost"]["at"], 5);
        assert_eq!(encoded["keyboardGap"], 8.0);
        value.items[0].text_area.as_mut().unwrap().max_height = 20.0;
        assert!(value.validate().is_err());
        value.items[0].text_area.as_mut().unwrap().max_height = 220.0;
        value.keyboard_gap = Some(f64::NAN);
        assert!(value.validate().is_err());
    }

    #[test]
    fn validates_native_search_text_bounds() {
        let mut value = navigation();
        value.presentation = Presentation::Search;
        value.items[0].search = Some(Search {
            value: "query".into(),
            revision: None,
            placeholder: Some("Search".into()),
            max_length: None,
        });
        assert!(value.validate().is_ok());
        value.items[0].search.as_mut().unwrap().value = "x".repeat(16385);
        assert!(value.validate().is_err());
        value.items[0].search = None;
        assert!(value.validate().is_err());
        value.items.clear();
        assert!(value.validate().is_err());
    }
}
