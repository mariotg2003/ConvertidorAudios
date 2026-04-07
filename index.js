var downloadBtn = document.getElementById("downloadBtn");
var audioNameInput = document.getElementById("textoAudio");
var audioLinkInput = document.getElementById("linkAudio");

let currentBlob = null; // se guarda el audio cargado para recortar más tarde

function downloadAudio(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();

  // Liberar memoria después de descargar
  URL.revokeObjectURL(url);
}

// crea el reproductor y los controles de recorte
function showAudioCutter(blob, baseName) {
  currentBlob = blob;
  const url = URL.createObjectURL(blob);
  const container = document.getElementById("cutterContainer");
  container.innerHTML = `
    <audio id="audioPreview" controls src="${url}"></audio>
    <div id="controls" style="margin-top:10px; display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
      <label>Inicio (seg):
        <input type="number" id="startTime" min="0" step="0.1" value="0" />
      </label>
      <label>Fin (seg):
        <input type="number" id="endTime" min="0" step="0.1" />
      </label>
      <button id="trimBtn">Recortar y descargar</button>
    </div>
  `;

  const audioEl = document.getElementById("audioPreview");
  const startInput = document.getElementById("startTime");
  const endInput = document.getElementById("endTime");

  audioEl.onloadedmetadata = () => {
    startInput.max = audioEl.duration;
    endInput.max = audioEl.duration;
    endInput.value = audioEl.duration.toFixed(2);
  };

  document.getElementById("trimBtn").addEventListener("click", async () => {
    const start = parseFloat(startInput.value);
    const end = parseFloat(endInput.value);
    if (isNaN(start) || isNaN(end) || start < 0 || end <= start) {
      alert("Tiempos inválidos");
      return;
    }

    try {
      const recortado = await trimAudio(currentBlob, start, end);
      downloadAudio(recortado, baseName + "_recortado.wav");
    } catch (e) {
      alert("Error recortando: " + e.message);
      console.error(e);
    }
  });
}

// recorta un Blob de audio entre dos segundos y devuelve otro Blob en formato WAV
async function trimAudio(blob, startSec, endSec) {
  const arrayBuffer = await blob.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

  const sampleRate = audioBuffer.sampleRate;
  const startSample = Math.floor(startSec * sampleRate);
  const endSample = Math.floor(endSec * sampleRate);
  const frameCount = endSample - startSample;

  const numChannels = audioBuffer.numberOfChannels;
  const newBuffer = audioCtx.createBuffer(numChannels, frameCount, sampleRate);

  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = audioBuffer
      .getChannelData(ch)
      .subarray(startSample, endSample);
    newBuffer.copyToChannel(channelData, ch, 0);
  }

  return bufferToWave(newBuffer, frameCount);
}

// convierte AudioBuffer a Blob WAV (esto es independiente del formato original)
function bufferToWave(abuffer, len) {
  var numOfChan = abuffer.numberOfChannels,
    btwLength = len * numOfChan * 2 + 44,
    btw = new ArrayBuffer(btwLength),
    view = new DataView(btw),
    channels = [],
    i,
    offset = 0,
    pos = 0;

  // cabecera WAV
  setUint32(0x46464952); // "RIFF"
  setUint32(btwLength - 8);
  setUint32(0x45564157); // "WAVE"
  setUint32(0x20746d66); // "fmt "
  setUint32(16); // longitud
  setUint16(1); // PCM
  setUint16(numOfChan);
  setUint32(abuffer.sampleRate);
  setUint32(abuffer.sampleRate * 2 * numOfChan);
  setUint16(numOfChan * 2);
  setUint16(16); // bits
  setUint32(0x61746164); // "data"
  setUint32(btwLength - pos - 4);

  for (i = 0; i < abuffer.numberOfChannels; i++)
    channels.push(abuffer.getChannelData(i));

  while (pos < btwLength) {
    for (i = 0; i < numOfChan; i++) {
      var sample = Math.max(-1, Math.min(1, channels[i][offset]));
      sample = (sample < 0 ? sample * 0x8000 : sample * 0x7fff) | 0;
      view.setInt16(pos, sample, true);
      pos += 2;
    }
    offset++;
  }

  return new Blob([btw], { type: "audio/wav" });

  function setUint16(data) {
    view.setUint16(pos, data, true);
    pos += 2;
  }

  function setUint32(data) {
    view.setUint32(pos, data, true);
    pos += 4;
  }
}

// manejador principal del botón de convertir

document
  .getElementById("downloadBtn")
  .addEventListener("click", async function (e) {
    e.preventDefault();

    const nombre = document.getElementById("textoAudio").value;
    const urlAudio = document.getElementById("linkAudio").value;

    if (!nombre || !urlAudio) {
      alert("Completa todos los campos");
      return;
    }

    try {
      const response = await fetch(urlAudio);
      if (!response.ok) throw new Error("No se pudo descargar el archivo");

      const blob = await response.blob();
      // en lugar de descargar inmediatamente, mostramos el cortador
      showAudioCutter(blob, nombre);
    } catch (error) {
      alert("Error: " + error.message);
      console.error(error);
    }
  });
