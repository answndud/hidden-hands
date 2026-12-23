// 만난 일꾼과 결말의 기록. 이 기기의 localStorage에만 둔다. 개인정보는 없다.
// 저장 형식: 'hidden-hands' → { "v": 1, "met": ["button", …], "off": "2026-12-23" | null }
// met은 부품의 이름이다. 이름을 바꾸면 모아 둔 사람의 기록이 사라지므로 바꾸지 않는다. 모르는 이름은 버리지 않고 그대로 둔다
const KEY = 'hidden-hands',
  VERSION = 1;

export const today = (date = new Date()) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');

const names = list => (Array.isArray(list) ? list.filter(k => typeof k === 'string') : []);

// store는 localStorage처럼 생긴 것. 막혀 있거나 없어도 이번 방문 동안은 모인다
export function createRoster(store, all) {
  let met = new Set(),
    off = null;
  const read = () => {
    try {
      const saved = JSON.parse(store.getItem(KEY));
      for (const kind of names(saved?.met)) met.add(kind);
      return saved;
    } catch {
      return null; // 처음 왔거나, 막혀 있거나, 망가졌다
    }
  };
  const write = () => {
    read(); // 다른 탭에서 만난 일꾼을 지우지 않는다
    try {
      store.setItem(KEY, JSON.stringify({ v: VERSION, met: [...met], off }));
    } catch {
      /* 저장할 수 없으면 이번 방문 동안만 기억한다 */
    }
  };
  const saved = read();
  if (typeof saved?.off === 'string') off = saved.off;

  const roster = {
    has: kind => met.has(kind),
    count: () => all.filter(k => met.has(k)).length,
    full: () => all.every(k => met.has(k)),
    // 처음 만났으면 참
    meet(kind) {
      if (met.has(kind) || !all.includes(kind)) return false;
      met.add(kind);
      write();
      return true;
    },
    // 불을 끈 날. 그날 하루만 닫혀 있다
    closed: (day = today()) => off === day,
    close(day = today()) {
      off = day;
      write();
    },
    open() {
      off = null;
      write();
    },
  };
  return roster;
}
