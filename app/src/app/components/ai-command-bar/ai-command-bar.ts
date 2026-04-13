import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AiCommandResponse, ApiService } from '../../services/api.service';

interface PresetCommand {
  label: string;
  command: string;
  ready: boolean;
}

interface PresetCategory {
  name: string;
  presets: PresetCommand[];
}

@Component({
  selector: 'app-ai-command-bar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-command-bar.html',
  styleUrl: './ai-command-bar.scss',
})
export class AiCommandBarComponent {
  @Input() enabled = true;
  @Input() loading = false;
  @Input() lastResponse: AiCommandResponse | null = null;
  @Output() commandSubmitted = new EventEmitter<string>();
  @Output() dismissed = new EventEmitter<void>();

  command = '';
  presetsOpen = false;

  // Mic state
  recording = false;
  transcribing = false;
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private audioChunks: Float32Array[] = [];

  constructor(private api: ApiService) {
  }

  categories: PresetCategory[] = [
    {
      name: 'Add Widgets',
      presets: [
        {label: 'Green Cross', command: 'Add a green cross widget', ready: true},
        {label: 'Produced Units', command: 'Add a produced units widget', ready: true},
        {label: 'Calendar Quality', command: 'Add a calendar quality widget', ready: true},
        {label: 'Calendar Cost', command: 'Add a calendar cost widget', ready: true},
        {label: 'Calendar Delivery', command: 'Add a calendar delivery widget', ready: true},
        {label: 'Calendar People', command: 'Add a calendar people widget', ready: true},
        {label: 'SQCDP Overview', command: 'Add a SQCDP widget', ready: true},
        {label: 'Todo List', command: 'Add a todo widget', ready: true},
        {label: '5S Audit', command: 'Add a 5S audit widget', ready: true},
        {label: 'Attendance', command: 'Add an attendance widget', ready: true},
      ],
    },
    {
      name: 'Move & Arrange',
      presets: [
        {label: 'Move to top right', command: 'Move the last widget to the top right', ready: true},
        {label: 'Move to top left', command: 'Move the last widget to the top left', ready: true},
        {label: 'Move to center', command: 'Move the last widget to the center', ready: true},
        {label: 'Move to bottom', command: 'Move the last widget to the bottom left', ready: true},
      ],
    },
    {
      name: 'Resize',
      presets: [
        {label: 'Make wider', command: 'Make the last widget wider', ready: true},
        {label: 'Make taller', command: 'Make the last widget taller', ready: true},
        {label: 'Make larger', command: 'Make the last widget larger', ready: true},
        {label: 'Make smaller', command: 'Make the last widget smaller', ready: true},
      ],
    },
    {
      name: 'Remove',
      presets: [
        {label: 'Delete last widget', command: 'Delete the last widget', ready: true},
        {label: 'Delete by type...', command: 'Delete the green cross widget', ready: true},
      ],
    },
    {
      name: 'Default Boards',
      presets: [
        { label: 'Standup', command: 'Standup', ready: true },
        { label: 'Weekly Performance Review', command: 'Weekly Performance Review', ready: true },
        { label: 'Improvement Meeting', command: 'Improvement Meeting', ready: true },
        { label: 'Workplace Organization', command: 'Workplace Organization', ready: true },
        { label: 'Shift Planning', command: 'Shift Planning', ready: true },
      ],
    },
    {
      name: 'Default Boards',
      presets: [
        { label: 'Standup', command: 'Standup', ready: true },
        { label: 'Weekly Performance Review', command: 'Weekly Performance Review', ready: true },
        { label: 'Improvement Meeting', command: 'Improvement Meeting', ready: true },
        { label: 'Workplace Organization', command: 'Workplace Organization', ready: true },
        { label: 'Shift Planning', command: 'Shift Planning', ready: true },
      ],
    },
  ];

  send() {
    if (!this.command.trim() || !this.enabled) return;
    this.commandSubmitted.emit(this.command.trim());
    this.presetsOpen = false;
  }

  usePreset(preset: PresetCommand) {
    if (!preset.ready) return;
    this.command = preset.command;
    this.presetsOpen = false;
    this.send();
  }

  togglePresets() {
    this.presetsOpen = !this.presetsOpen;
  }

  clearCommand() {
    this.command = '';
  }

  dismiss() {
    this.dismissed.emit();
  }

  // ── Mic Recording ──────────────────────────────────────────

  async toggleRecording() {
    if (this.recording) {
      this.stopRecording();
    } else {
      await this.startRecording();
    }
  }

  private async startRecording() {
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {channelCount: 1, sampleRate: 16000}
      });

      this.audioContext = new AudioContext();
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      // ScriptProcessorNode: bufferSize 4096, 1 input channel, 1 output channel
      this.processorNode = this.audioContext.createScriptProcessor(4096, 1, 1);
      this.audioChunks = [];

      this.processorNode.onaudioprocess = (event) => {
        const channelData = event.inputBuffer.getChannelData(0);
        this.audioChunks.push(new Float32Array(channelData));
      };

      this.sourceNode.connect(this.processorNode);
      this.processorNode.connect(this.audioContext.destination);
      this.recording = true;
    } catch (err) {
      console.error('Mic access denied or unavailable:', err);
    }
  }

  private stopRecording() {
    this.recording = false;

    this.processorNode?.disconnect();
    this.sourceNode?.disconnect();
    this.mediaStream?.getTracks().forEach(t => t.stop());

    if (this.audioChunks.length === 0 || !this.audioContext) {
      this.cleanupAudio();
      return;
    }

    // Merge all captured chunks
    const totalLength = this.audioChunks.reduce((sum, c) => sum + c.length, 0);
    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of this.audioChunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    // Resample from AudioContext sample rate to 16 kHz
    const resampled = this.resample(merged, this.audioContext.sampleRate, 16000);

    // Encode as 16-bit PCM WAV
    const wavBlob = this.encodeWav(resampled, 16000);

    this.cleanupAudio();
    this.sendAudioForTranscription(wavBlob);
  }

  private sendAudioForTranscription(blob: Blob) {
    this.transcribing = true;
    this.api.transcribeAudio(blob).subscribe({
      next: (res) => {
        this.transcribing = false;
        if (res.text?.trim()) {
          this.command = res.text.trim();
        }
      },
      error: (err) => {
        this.transcribing = false;
        console.error('Transcription failed:', err);
      },
    });
  }

  private cleanupAudio() {
    this.audioContext?.close();
    this.audioContext = null;
    this.sourceNode = null;
    this.processorNode = null;
    this.audioChunks = [];
  }

  private resample(data: Float32Array, fromRate: number, toRate: number): Float32Array {
    if (fromRate === toRate) return data;
    const ratio = fromRate / toRate;
    const newLength = Math.round(data.length / ratio);
    const result = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const srcIndex = i * ratio;
      const low = Math.floor(srcIndex);
      const high = Math.min(low + 1, data.length - 1);
      const frac = srcIndex - low;
      result[i] = data[low] * (1 - frac) + data[high] * frac;
    }
    return result;
  }

  private encodeWav(samples: Float32Array, sampleRate: number): Blob {
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);
    const dataSize = samples.length * (bitsPerSample / 8);
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // RIFF header
    this.writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    this.writeString(view, 8, 'WAVE');

    // fmt subchunk
    this.writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);          // subchunk size
    view.setUint16(20, 1, true);           // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);

    // data subchunk
    this.writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    // PCM samples (float → int16)
    let pos = 44;
    for (let i = 0; i < samples.length; i++) {
      const clamped = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(pos, clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF, true);
      pos += 2;
    }

    return new Blob([buffer], {type: 'audio/wav'});
  }

  private writeString(view: DataView, offset: number, str: string) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }
}
