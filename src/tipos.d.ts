declare module 'fit-file-parser' {
  export default class FitParser {
    constructor(opciones?: Record<string, unknown>);
    parse(
      datos: ArrayBuffer,
      callback: (error: Error | null, datos: unknown) => void,
    ): void;
  }
}
