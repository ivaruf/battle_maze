/* beat.js — a clock for a hidden tab. The page's own timers nearly stop there, a worker's do not, and in a match with others nobody may stand still. */
setInterval(() => postMessage(0), 33);
