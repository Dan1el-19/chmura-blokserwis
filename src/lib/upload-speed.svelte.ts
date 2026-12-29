const WINDOW_MS = 5_000;
const TICK_MS = 500;
/** How long the last reading stays after sending stops, so that many small files do not make it blink. */
const KEEP_MS = 2_000;

/** How fast files are being sent, averaged over the last few seconds of sending. The time between files does not count. */
export class UploadSpeed {
	/** Bytes per second; unknown until enough has been sent to tell. */
	bytesPerSecond = $state<number>();
	/** Whether the bytes go straight to the server in the home network. */
	atHome = $state(false);
	#samples: { at: number; bytes: number }[] = [];
	/** Time spent sending before `#since`. */
	#spent = 0;
	#since?: number;
	#tick?: ReturnType<typeof setInterval>;
	#forget?: ReturnType<typeof setTimeout>;

	add(bytes: number, atHome: boolean): void {
		if (this.#since === undefined) this.#begin();
		// The two ways differ too much to share an average.
		if (atHome !== this.atHome) this.#restart();
		this.atHome = atHome;
		this.#samples.push({ at: this.#clock(), bytes });
	}

	/** Nothing is being sent now. */
	pause(): void {
		if (this.#since === undefined) return;
		this.#measure();
		this.#spent = this.#clock();
		this.#since = undefined;
		clearInterval(this.#tick);
		this.#forget = setTimeout(() => this.reset(), KEEP_MS);
	}

	reset(): void {
		clearInterval(this.#tick);
		clearTimeout(this.#forget);
		this.#since = undefined;
		this.#restart();
		this.atHome = false;
	}

	#begin(): void {
		clearTimeout(this.#forget);
		this.#since = performance.now();
		// Without progress events the reading still has to fall.
		this.#tick = setInterval(() => this.#measure(), TICK_MS);
	}

	#restart(): void {
		this.#samples = [];
		this.#spent = 0;
		if (this.#since !== undefined) this.#since = performance.now();
		this.bytesPerSecond = undefined;
	}

	#clock(): number {
		return this.#spent + (this.#since === undefined ? 0 : performance.now() - this.#since);
	}

	#measure(): void {
		const now = this.#clock();
		this.#samples = this.#samples.filter(({ at }) => at > now - WINDOW_MS);
		const span = Math.min(now, WINDOW_MS);
		if (span < TICK_MS) return;
		this.bytesPerSecond = (this.#samples.reduce((sum, { bytes }) => sum + bytes, 0) / span) * 1000;
	}
}
