import { useHttp } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { transcribe } from '@/routes/day';

export type VoiceInputStatus = 'idle' | 'recording' | 'transcribing';

type UseVoiceInputOptions = {
    onTranscript: (text: string) => void;
    onError?: (message: string) => void;
};

/**
 * How many recent loudness samples the waveform keeps, and how often it takes one.
 */
const levelSamples = 48;
const levelInterval = 80;

/**
 * Pick the first recording format this browser can produce.
 */
function supportedMimeType(): string | undefined {
    return [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
    ].find((type) => MediaRecorder.isTypeSupported(type));
}

/**
 * Ask for the microphone, or null when the browser or the person says no.
 *
 * The try/catch lives out here because the React Compiler skips hooks that hold one.
 */
async function openMicrophone(): Promise<MediaStream | null> {
    try {
        return await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
        return null;
    }
}

/**
 * A recorder for the stream in the first format this browser supports, or null when it cannot record it.
 */
function recorderFor(stream: MediaStream): MediaRecorder | null {
    const mimeType = supportedMimeType();

    try {
        return new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch {
        return null;
    }
}

/**
 * Record from the microphone and turn the clip into text through the server.
 * While recording, it reports the elapsed time and the recent loudness for a waveform.
 */
export function useVoiceInput({ onTranscript, onError }: UseVoiceInputOptions) {
    const [status, setStatus] = useState<VoiceInputStatus>('idle');
    const [elapsed, setElapsed] = useState(0);
    const [levels, setLevels] = useState<number[]>([]);
    const recorder = useRef<MediaRecorder | null>(null);
    const chunks = useRef<Blob[]>([]);
    const discarded = useRef(false);
    const meter = useRef<{
        context: AudioContext | null;
        frame: number;
    } | null>(null);
    const { setData, post } = useHttp<{ audio: File | null }, { text: string }>(
        { audio: null },
    );

    const [supported, setSupported] = useState(false);

    useEffect(() => {
        setSupported(
            !!navigator.mediaDevices?.getUserMedia &&
                typeof MediaRecorder !== 'undefined',
        );
    }, []);

    const stopMeter = () => {
        if (meter.current) {
            cancelAnimationFrame(meter.current.frame);
            void meter.current.context?.close();
            meter.current = null;
        }
    };

    useEffect(
        () => () => {
            discarded.current = true;
            stopMeter();
            recorder.current?.stream
                .getTracks()
                .forEach((track) => track.stop());
        },
        [],
    );

    /**
     * Sample the loudness of the stream for the waveform, and tick the timer.
     */
    const startMeter = (stream: MediaStream) => {
        const startedAt = performance.now();
        let sampledAt = 0;
        let analyser: AnalyserNode | null = null;
        let context: AudioContext | null = null;

        try {
            context = new AudioContext();
            analyser = context.createAnalyser();
            analyser.fftSize = 512;
            context.createMediaStreamSource(stream).connect(analyser);
        } catch {
            analyser = null;
        }

        const samples = new Uint8Array(analyser?.fftSize ?? 0);

        const tick = (now: number) => {
            if (now - sampledAt >= levelInterval) {
                sampledAt = now;
                setElapsed(now - startedAt);

                if (analyser) {
                    analyser.getByteTimeDomainData(samples);

                    let sum = 0;

                    for (const sample of samples) {
                        sum += ((sample - 128) / 128) ** 2;
                    }

                    const level = Math.min(
                        1,
                        Math.sqrt(sum / samples.length) * 4,
                    );

                    setLevels((previous) =>
                        [...previous, level].slice(-levelSamples),
                    );
                }
            }

            if (meter.current) {
                meter.current.frame = requestAnimationFrame(tick);
            }
        };

        meter.current = {
            context,
            frame: requestAnimationFrame(tick),
        };
    };

    /**
     * Start recording. Resolves false when the microphone could not be opened or the recording was cancelled first.
     */
    const start = async (): Promise<boolean> => {
        if (status !== 'idle' || recorder.current) {
            return false;
        }

        discarded.current = false;

        const stream = await openMicrophone();

        if (stream === null) {
            onError?.('Microphone access is needed for voice notes.');
            setStatus('idle');

            return false;
        }

        if (discarded.current) {
            stream.getTracks().forEach((track) => track.stop());

            return false;
        }

        const mediaRecorder = recorderFor(stream);

        if (mediaRecorder === null) {
            stream.getTracks().forEach((track) => track.stop());
            onError?.('Microphone access is needed for voice notes.');
            setStatus('idle');

            return false;
        }

        chunks.current = [];
        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                chunks.current.push(event.data);
            }
        };
        mediaRecorder.onstop = async () => {
            stream.getTracks().forEach((track) => track.stop());
            stopMeter();
            recorder.current = null;
            setElapsed(0);
            setLevels([]);

            const type = mediaRecorder.mimeType || 'audio/webm';
            const extension = type.includes('mp4')
                ? 'mp4'
                : type.includes('ogg')
                  ? 'ogg'
                  : 'webm';
            const blob = new Blob(chunks.current, { type });

            if (discarded.current || blob.size === 0) {
                setStatus('idle');

                return;
            }

            setStatus('transcribing');
            setData(
                'audio',
                new File([blob], `voice-note.${extension}`, { type }),
            );

            const result = await post(transcribe.url()).catch(() => null);

            if (result === null) {
                onError?.("Couldn't transcribe that. Try again.");
            } else if (result.text) {
                onTranscript(result.text);
            }

            setStatus('idle');
        };

        recorder.current = mediaRecorder;
        mediaRecorder.start();
        startMeter(stream);
        setStatus('recording');

        return true;
    };

    /**
     * Stop recording and send the clip to be transcribed.
     */
    const stop = () => {
        if (recorder.current?.state === 'recording') {
            recorder.current.stop();
        }
    };

    /**
     * Stop recording and throw the clip away, even while the microphone is still opening.
     */
    const cancel = () => {
        discarded.current = true;
        stop();
    };

    return { status, supported, elapsed, levels, start, stop, cancel };
}
