// Iconos SVG propios de MapAitor: trazo fino, coherentes, sin recursos
// externos ni librerías. Se inyectan en los elementos con [data-icono].

const TRAZOS: Record<string, string> = {
  marca:
    '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/><path d="M6.2 14.8c1.8-1 3-2.6 3.8-4.8.7 2 2 3.4 3.9 4.3" stroke-dasharray="2.4 2.2"/>',
  buscar: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  compartir:
    '<circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="5.5" r="2.6"/><circle cx="17.5" cy="18.5" r="2.6"/><path d="m8.4 10.8 6.7-4M8.4 13.2l6.7 4"/>',
  guardar:
    '<path d="M5 4h11l3 3v13H5Z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  abrir:
    '<path d="M4 7a2 2 0 0 1 2-2h4l2 2.5h6a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/>',
  lugar:
    '<path d="M12 21s-6.5-5.4-6.5-10.4A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.6C18.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.6" r="2.4"/>',
  estilo:
    '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.7-.8 1.7-1.6 0-.7-.4-1.1-.4-1.8 0-.9.7-1.6 1.8-1.6H17a4.5 4.5 0 0 0 4.5-4.4C21.3 6.4 17.1 3.5 12 3.5Z"/><circle cx="7.6" cy="10" r="1.15" fill="currentColor" stroke="none"/><circle cx="11.4" cy="7.2" r="1.15" fill="currentColor" stroke="none"/><circle cx="15.6" cy="9.4" r="1.15" fill="currentColor" stroke="none"/>',
  capas:
    '<path d="m12 4 8.5 4.2L12 12.4 3.5 8.2Z"/><path d="m4.6 12.4 7.4 3.7 7.4-3.7M4.6 16.2l7.4 3.7 7.4-3.7"/>',
  salida:
    '<path d="M12 4v10.5M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
  descargar:
    '<path d="M12 4v10.5M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
  foto:
    '<rect x="3.5" y="5.5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.7"/><path d="m5 17.5 4.8-4.6 3.4 3.2 2.6-2.4 3.2 3.8"/>',
  nota:
    '<path d="M5 4h14v11H9l-4 4Z"/><path d="M8.5 8.5h7M8.5 11.8h4.5"/>',
  ruta:
    '<circle cx="6" cy="18" r="2.4"/><circle cx="18" cy="6" r="2.4"/><path d="M8.2 16.6C12 13 9 10.5 12.4 8.2" stroke-dasharray="2.6 2.4"/>',
  brujula:
    '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-1.8 5.2-5.2 1.8 1.8-5.2Z"/><circle cx="12" cy="12" r="0.6" fill="currentColor"/>',
  ojo: '<path d="M3 12s3.2-5.5 9-5.5S21 12 21 12s-3.2 5.5-9 5.5S3 12 3 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  ojoCerrado:
    '<path d="M4 5.5 20 19M9.9 7.2A8.7 8.7 0 0 1 12 6.5c5.8 0 9 5.5 9 5.5a17.6 17.6 0 0 1-3 3.4M6 9.2A16.9 16.9 0 0 0 3 12s3.2 5.5 9 5.5c1.3 0 2.5-.3 3.6-.8"/>',
  encuadrar:
    '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>',
  papelera:
    '<path d="M4.5 6.5h15M9.5 6V4.5h5V6M6.5 6.5l1 13h9l1-13M10 10.5v5M14 10.5v5"/>',
  subir: '<path d="M12 19V6M6.5 11 12 5.5 17.5 11"/>',
  bajar: '<path d="M12 5v13M6.5 13 12 18.5 17.5 13"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  candado:
    '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  candadoAbierto:
    '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.9-.8"/>',
  plano:
    '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/>',
  girar: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 3.5V8h-4.5"/>',
  copiar:
    '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5.5 15h-1A1.5 1.5 0 0 1 3 13.5v-8A1.5 1.5 0 0 1 4.5 4h8A1.5 1.5 0 0 1 14 5.5v1"/>',
  enlace:
    '<path d="M10.5 13.5a4.2 4.2 0 0 0 6 0l3-3a4.24 4.24 0 1 0-6-6l-1.5 1.5"/><path d="M13.5 10.5a4.2 4.2 0 0 0-6 0l-3 3a4.24 4.24 0 1 0 6 6l1.5-1.5"/>',
  correo:
    '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>',
  mensaje:
    '<path d="M20 12.2A8 8 0 0 1 8.4 19L4 20.2l1.3-4.1A8 8 0 1 1 20 12.2Z"/><path d="M8.8 10.2c.5 2.4 2.4 4.3 4.9 4.9l1.2-1.4 2.5 1c-.2 1.4-1.2 2.2-2.6 2.1-4-.3-7.7-3.9-8-8-.1-1.4.7-2.4 2.1-2.6l1 2.5Z"/>',
  qr: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><path d="M13.5 13.5h3v3h-3zM20 16.5v3.5h-3.5M16.5 20H13.5"/>',
  check: '<path d="m4.5 12.5 5 5L19.5 7"/>',
  cerrar: '<path d="m6 6 12 12M18 6 6 18"/>',
  ubicacion:
    '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="7"/>',
  teclado:
    '<rect x="3" y="6.5" width="18" height="11" rx="2"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7 14h10"/>',
};

export type NombreIcono = keyof typeof TRAZOS;

/** Devuelve el SVG inline de un icono, heredando el color del texto. */
export function icono(nombre: NombreIcono, clase = 'icono'): string {
  return (
    `<svg class="${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
    `stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ` +
    `aria-hidden="true" focusable="false">${TRAZOS[nombre] ?? ''}</svg>`
  );
}

/** Rellena todos los elementos [data-icono] del documento. */
export function pintarIconos(raiz: ParentNode = document): void {
  raiz.querySelectorAll<HTMLElement>('[data-icono]').forEach((el) => {
    const nombre = el.dataset.icono as NombreIcono;
    if (nombre && TRAZOS[nombre]) el.innerHTML = icono(nombre);
  });
}
