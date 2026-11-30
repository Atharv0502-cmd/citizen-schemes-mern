/* Safe JSON storage wrappers (localStorage / sessionStorage may be blocked or contain bad JSON). */
const make = (area) => ({
  get(k, fb = null) { try { const v = window[area].getItem(k); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } },
  set(k, v) { try { window[area].setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  remove(k) { try { window[area].removeItem(k); } catch (e) { /* ignore */ } }
});
export const local = make('localStorage');
export const session = make('sessionStorage');
