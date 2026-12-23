import { prefersReducedMotion } from 'svelte/motion';

/** Where an option lies in the switch, in pixels. */
export type Box = { center: number; width: number; height: number };

type Value = { now: number; speed: number; target: number };

/** `response` is the time of one swing in seconds; damping below 1 overshoots. */
const spring = (response: number, damping: number) => ({
	pull: (2 * Math.PI / response) ** 2,
	drag: 4 * Math.PI * damping / response
});

const SLIDE = spring(0.42, 0.7);
const FOLLOW = spring(0.13, 0.95);
const WIDTH = spring(0.3, 0.55);
const RISE = spring(0.2, 0.82);
const SINK = spring(0.16, 1);

const STEP = 0.004;
/** How long the drop stays raised after it stops, in seconds. */
const REST = 0.2;
/** How far the drop may reach outside the switch; more could make a phone page scroll sideways. */
const OVERHANG = 8;
const RADIUS = 10;

/**
 * The marker of a switch: raised while held, stretched by its speed, sprung onto the chosen option.
 * `Spring` from svelte/motion moves differently on 60 Hz and 120 Hz screens, so this one counts in fixed steps.
 */
export class Droplet {
	shape = $state.raw<{ left: number; width: number; height: number; radius: number; lift: number }>();

	#x: Value = { now: 0, speed: 0, target: 0 };
	#width: Value = { now: 0, speed: 0, target: 0 };
	#lift: Value = { now: 0, speed: 0, target: 0 };
	#box?: Box;
	#track = 0;
	#held = false;
	#following = false;
	#still = 0;
	#frame = 0;
	#last = 0;

	/** Puts the marker on the option at once, e.g. after the switch changed its size. */
	place(box: Box, track: number) {
		this.#track = track;
		this.#aim(box);
		if (!this.#following) this.#jump(this.#x);
		this.#jump(this.#width);
		this.#draw();
	}

	moveTo(box: Box) {
		if (box === this.#box) return;
		this.#aim(box);
		this.#run();
	}

	hold() {
		this.#held = true;
		if (prefersReducedMotion.current) return;
		this.#lift.target = 1;
		this.#still = 0;
		this.#run();
	}

	follow(center: number) {
		if (prefersReducedMotion.current) return;
		this.#following = true;
		this.#x.target = center;
		this.#run();
	}

	release() {
		this.#held = false;
		this.#following = false;
		if (this.#box) this.#x.target = this.#box.center;
		this.#run();
	}

	stop() {
		cancelAnimationFrame(this.#frame);
		this.#frame = 0;
	}

	#aim(box: Box) {
		this.#box = box;
		this.#width.target = box.width;
		if (!this.#following) this.#x.target = box.center;
	}

	#jump(value: Value) {
		value.now = value.target;
		value.speed = 0;
	}

	#run() {
		if (prefersReducedMotion.current) {
			this.stop();
			this.#lift.target = 0;
			for (const value of [this.#x, this.#width, this.#lift]) this.#jump(value);
			this.#draw();
		} else if (!this.#frame) {
			this.#last = performance.now();
			this.#frame = requestAnimationFrame(this.#tick);
		}
	}

	#tick = (now: number) => {
		// A long pause, e.g. a hidden tab, counts as one slow frame.
		const time = Math.min(Math.max((now - this.#last) / 1000, 0), 0.034);
		this.#last = now;
		const steps = Math.ceil(time / STEP);
		for (let i = 0; i < steps; i++) {
			this.#move(this.#x, this.#following ? FOLLOW : SLIDE, time / steps);
			this.#move(this.#width, WIDTH, time / steps);
			this.#move(this.#lift, this.#lift.target ? RISE : SINK, time / steps);
		}

		const arrived = [this.#x, this.#width].every((value) => Math.abs(value.now - value.target) < 0.5 && Math.abs(value.speed) < 25);
		this.#still = arrived && !this.#held ? this.#still + time : 0;
		if (this.#still > REST) this.#lift.target = 0;

		const flat = !this.#lift.target && Math.abs(this.#lift.now) < 0.002 && Math.abs(this.#lift.speed) < 0.02;
		const done = arrived && flat && !this.#held;
		if (done) for (const value of [this.#x, this.#width, this.#lift]) this.#jump(value);
		this.#draw();
		this.#frame = done ? 0 : requestAnimationFrame(this.#tick);
	};

	#move(value: Value, { pull, drag }: { pull: number; drag: number }, time: number) {
		value.speed += (pull * (value.target - value.now) - drag * value.speed) * time;
		value.now += value.speed * time;
	}

	#draw() {
		if (!this.#box) return;
		const lift = Math.max(this.#lift.now, 0);
		const stretch = Math.min(Math.abs(this.#x.speed) / 1500, 1) * (0.35 + 0.65 * Math.min(lift, 1));
		const wide = this.#width.now * (1 + 0.13 * lift) * (1 + 0.32 * stretch);
		const height = this.#box.height * (1 + 0.36 * lift) * (1 - 0.22 * stretch);
		// Against the end of the switch the drop flattens instead of leaving it.
		const left = Math.max(this.#x.now - wide / 2, -OVERHANG * lift);
		const right = Math.min(this.#x.now + wide / 2, this.#track + OVERHANG * lift);
		this.shape = {
			left,
			width: Math.max(right - left, 0),
			height,
			radius: RADIUS + (height / 2 - RADIUS) * Math.min(lift, 1),
			lift: Math.min(lift, 1)
		};
	}
}
