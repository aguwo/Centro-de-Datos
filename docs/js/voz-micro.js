// Paso 286: el micrófono de la voz en vivo (AudioWorklet). El servidor espera s16le 16 kHz en tramas de 20 ms
// (320 muestras, una por mensaje); el navegador graba a su propia frecuencia (44,1 o 48 kHz), así que aquí se convierte.
export const HZ = 16000, TRAMA = 320;

// Cada muestra de salida es el promedio del tramo de entrada que le toca (filtra lo agudo que sobra).
export function crearTramador(hzEntrada, alTrama) {
  const paso = hzEntrada / HZ;
  let trama = new Int16Array(TRAMA), n = 0, suma = 0, cuantas = 0, leidas = 0, corte = paso;
  return (entrada) => {
    for (const v of entrada) {
      suma += v; cuantas++; leidas++;
      while (leidas >= corte) {
        const m = Math.max(-1, Math.min(1, suma / cuantas));
        trama[n++] = Math.round(m * 32767);
        corte += paso;
        if (n === TRAMA) { alTrama(trama); trama = new Int16Array(TRAMA); n = 0; }
        if (leidas < corte) { suma = 0; cuantas = 0; } // si sube la frecuencia, se repite la misma
      }
    }
  };
}

if (typeof registerProcessor === "function") {
  registerProcessor("voz-micro", class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.tramar = crearTramador(sampleRate, (t) => this.port.postMessage(t.buffer, [t.buffer]));
    }
    process([entrada]) {
      if (entrada[0]) this.tramar(entrada[0]);
      return true;
    }
  });
}
