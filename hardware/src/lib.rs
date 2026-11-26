//! Graphics transfer boundary. Quantized color and material form a four-byte texel per vertex.
/// Byte span of N packed RGB/material vertices according to vTensor.
#[no_mangle]
pub extern "C" fn color_span(vertices: u32) -> u32 {
    if vertices == 0 { return 0; }
    let stride = u64::from(vertices) * 4;
    let layout = vtensor_layout::Adt0::C0(4, vertices.into(), 1, 1, 1, 4, stride, 0, 1, 1);
    match vtensor_layout::run(layout) {
        Ok(vtensor_layout::Adt1::C1(bytes)) => u32::try_from(bytes).unwrap_or(0),
        _ => 0,
    }
}

/// vRAM selects a fill, indexed palette, or literal block for up to 4 KiB of colors.
#[no_mangle]
pub extern "C" fn color_page(length: u32, colors: u32) -> i32 {
    if length == 0 || length > 4096 || length % 4 != 0 || colors == 0 || colors > length / 4 { return -1; }
    let indexed_bytes = colors * 4 + length / 4;
    let palette = if colors <= 256 && indexed_bytes < length { u64::from(indexed_bytes) } else { 4096 };
    match vram_representation::run(colors == 1, 4096, palette, 4096, 4096) {
        vram_representation::Adt0::C0 => 0,
        vram_representation::Adt0::C2 => 2,
        vram_representation::Adt0::C3 => 3,
        _ => -1,
    }
}
