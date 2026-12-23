// Touch input, written by the on-screen controls and read by the player each frame.
export const touch = {
    /** joystick, -1..1: x = strafe right, y = forward */
    moveX: 0,
    moveY: 0,
    /** look drag since the last frame, in CSS pixels (the player consumes and zeroes it) */
    lookX: 0,
    lookY: 0,
    jump: false,     // held: jump / fly up
    down: false,     // held: fly down
    run: false,      // toggled: run / fly fast
    /** one-shot presses, cleared by the player */
    jumpPressed: false,
    flyPressed: false,
    viewPressed: false,
    grabPressed: false,  // pick up / throw
};
