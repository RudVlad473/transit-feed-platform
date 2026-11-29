/** The fields of deck.gl's once-a-second metrics that the readout shows; the callback's object has more. */
export type MetricsSample = {
    readonly fps: number;
    readonly cpuTimePerFrame: number;
    readonly gpuTimePerFrame: number;
    readonly updateAttributesTime: number;
    readonly updateAttributesCount: number;
};

/**
 * One line for the readout and the console. deck.gl reports a gpuTimePerFrame of 0 when no GPU
 * timer query has resolved (the device is not given debugGPUTime, or the browser has none), and a
 * real frame never takes 0 ms, so 0 reads as n/a and not as an instant frame.
 */
export const formatMetrics = (sample: MetricsSample): string => {
    const gpu = sample.gpuTimePerFrame > 0 ? `${sample.gpuTimePerFrame.toFixed(2)} ms` : "n/a";
    return [
        `fps ${sample.fps.toFixed(1)}`,
        `cpu ${sample.cpuTimePerFrame.toFixed(2)} ms/frame`,
        `gpu ${gpu}/frame`,
        `attributes ${sample.updateAttributesCount.toString()} in ${sample.updateAttributesTime.toFixed(2)} ms`,
    ].join(" | ");
};
