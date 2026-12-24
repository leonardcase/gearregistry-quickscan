// The OCR runtime generates previews from an owned canvas. Reject any
// unexpected URL instead of allowing an OCR/metadata value to trigger a fetch.
export function isLocalCropPreview(value) {
 return typeof value==='string'&&(
  value.startsWith('data:image/jpeg;base64,')&&value.length>23||
  value.startsWith('data:image/png;base64,')&&value.length>22
 );
}
