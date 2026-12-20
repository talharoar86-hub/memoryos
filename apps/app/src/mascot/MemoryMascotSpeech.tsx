'use client';

interface MemoryMascotSpeechProps {
  children: string;
}

export function MemoryMascotSpeech({ children }: MemoryMascotSpeechProps) {
  return (
    <div className="memory-mascot-speech">
      <p className="memory-mascot-speech-text">{children}</p>
    </div>
  );
}
