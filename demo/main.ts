import { mount } from 'svelte';
import { install } from './fakes.js';
import Demo from './Demo.svelte';

await install();
mount(Demo, { target: document.getElementById('app')! });
