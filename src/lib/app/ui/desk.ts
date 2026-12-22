import { MediaQuery } from 'svelte/reactivity';

/** Whether the computer layout is shown; the same width as `--breakpoint-desk` in app.css. */
export const desk = new MediaQuery('min-width: 900px');
