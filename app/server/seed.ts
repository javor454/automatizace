// Deterministic seed data (AC-CLI-06, AC-ORD-25, kap. 4 spec-app).
// Dates are relative to "now" so dashboard tiles like "this month" stay meaningful.
import { run } from './db.ts';
import { hashPassword } from './domain/password.ts';

export const SEED_PASSWORD = 'Barkleys123!';

const USERS = [
  { login: 'poradce', first: 'Petra', last: 'Poradcová', role: 'advisor', branch: 'praha', status: 'active' },
  { login: 'poradce.brno', first: 'Bohumil', last: 'Brněnský', role: 'advisor', branch: 'brno', status: 'active' },
  { login: 'manazer', first: 'Marie', last: 'Manažerová', role: 'manager', branch: 'praha', status: 'active' },
  { login: 'manazer.brno', first: 'Miroslav', last: 'Moravec', role: 'manager', branch: 'brno', status: 'active' },
  { login: 'admin', first: 'Adam', last: 'Administrátor', role: 'admin', branch: null, status: 'active' },
  { login: 'blokovany', first: 'Bořek', last: 'Blokovaný', role: 'advisor', branch: 'praha', status: 'blocked' },
];

type SeedClient = [first: string, last: string, female: boolean, birth: string, street: string, inactive?: boolean];

const PRAHA: SeedClient[] = [
  ['Jan', 'Novák', false, '1980-03-14', 'Vinohradská 12'],
  ['Tomáš', 'Svoboda', false, '1975-11-02', 'Korunní 45'],
  ['Lucie', 'Novotná', true, '1990-07-21', 'Na Příkopě 3'],
  ['Jana', 'Dvořáková', true, '1985-06-12', 'Lidická 8'],
  ['Petr', 'Černý', false, '1968-01-30', 'Bělehradská 101'],
  ['Eva', 'Procházková', true, '1979-09-09', 'Sokolovská 77'],
  ['Martin', 'Kučera', false, '1992-12-24', 'Jugoslávská 5'],
  ['Kateřina', 'Veselá', true, '1988-04-18', 'Francouzská 20', true],
  ['Jiří', 'Horák', false, '1970-05-05', 'Plzeňská 210'],
  ['Hana', 'Němcová', true, '1983-02-28', 'Seifertova 15'],
  ['Pavel', 'Marek', false, '1995-08-16', 'Milady Horákové 66'],
  ['Tereza', 'Pospíšilová', true, '1998-10-01', 'Dejvická 30'],
  ['Lukáš', 'Pokorný', false, '1987-03-03', 'Evropská 140'],
  ['Markéta', 'Hájková', true, '1976-06-25', 'Táborská 9'],
  ['David', 'Král', false, '1991-01-11', 'Nuselská 54'],
  ['Veronika', 'Jelínková', true, '1993-11-19', 'Budějovická 2'],
  ['Michal', 'Růžička', false, '1982-07-07', 'Vršovická 88', true],
  ['Barbora', 'Benešová', true, '1997-05-29', 'Holečkova 41'],
  ['Ondřej', 'Fiala', false, '1973-09-14', 'Radlická 17'],
  ['Zuzana', 'Sedláčková', true, '1986-12-03', 'Křižíkova 60'],
  ['Jakub', 'Doležal', false, '1999-02-14', 'Thámova 11'],
  ['Monika', 'Zemanová', true, '1981-08-08', 'Českomoravská 25'],
  ['Roman', 'Kolář', false, '1969-04-22', 'Kolbenova 33'],
  ['Alena', 'Navrátilová', true, '1972-10-10', 'Chodovská 4'],
  ['Filip', 'Čermák', false, '1994-06-06', 'Opatovská 19'],
  ['Simona', 'Urbanová', true, '1989-01-27', 'Archeologická 7'],
  ['Vojtěch', 'Chalupa', false, '1984-03-31', 'Ruská 52'],
];

const BRNO: SeedClient[] = [
  ['Karel', 'Kovář', false, '1977-02-17', 'Masarykova 14'],
  ['Ivana', 'Blažková', true, '1985-09-23', 'Kounicova 30'],
  ['Josef', 'Kříž', false, '1966-12-12', 'Veveří 61'],
  ['Petra', 'Malá', true, '1994-04-04', 'Lidická 22'],
  ['Stanislav', 'Musil', false, '1980-08-30', 'Údolní 5', true],
  ['Lenka', 'Šimková', true, '1991-03-15', 'Cejl 48'],
  ['Radek', 'Konečný', false, '1988-11-11', 'Křenová 70'],
  ['Michaela', 'Vlčková', true, '1996-07-19', 'Botanická 13'],
  ['Aleš', 'Polák', false, '1974-05-26', 'Štefánikova 90'],
  ['Kristýna', 'Matoušková', true, '1999-01-08', 'Palackého 120', true],
  ['Milan', 'Kopecký', false, '1971-10-29', 'Nové sady 2'],
  ['Gabriela', 'Holubová', true, '1983-06-02', 'Hybešova 37'],
];

// Fixed RČ for the B04 search scenario (spec-app AC-CLI-06).
const FIXED_RC: Record<string, string> = { 'Jana Dvořáková': '8556123455' };

export function makeRc(birth: string, female: boolean, seq: number): string {
  const [y, m, d] = birth.split('-').map(Number);
  const yy = String(y % 100).padStart(2, '0');
  const mm = String(m + (female ? 50 : 0)).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  for (let s = seq; ; s++) {
    const first9 = `${yy}${mm}${dd}${String(s % 1000).padStart(3, '0')}`;
    const check = (11 - ((Number(first9) * 10) % 11)) % 11;
    if (check < 10) return `${first9}${check}`;
  }
}

const ascii = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Deterministic hand-like signature so seeded contracts look signed too.
function seedSignature(seed: number): [number, number][][] {
  const main: [number, number][] = [];
  for (let i = 0; i <= 60; i++) {
    const x = 40 + i * 6;
    const y = 110 - Math.sin(i / (3 + (seed % 3))) * 35 - Math.cos(i / 7) * 10;
    main.push([Math.round(x), Math.round(y)]);
  }
  return [main, [[60, 140], [300, 135]]];
}

const daysAgo = (n: number, minutes = 0) => new Date(Date.now() - n * 86_400_000 - minutes * 60_000).toISOString();

export function seed() {
  const hash = hashPassword(SEED_PASSWORD);
  const userIds: Record<string, number> = {};
  for (const u of USERS) {
    userIds[u.login] = run(
      'INSERT INTO users (login, first_name, last_name, role, branch, status, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
      u.login, u.first, u.last, u.role, u.branch, u.status, hash,
    );
  }

  const clientIds: Record<string, number> = {};
  const insertClients = (list: SeedClient[], branch: string, city: string, psc: string, creator: string, phonePrefix: string) => {
    list.forEach(([first, last, female, birth, street, inactive], i) => {
      const rc = FIXED_RC[`${first} ${last}`] ?? makeRc(birth, female, 100 + i * 7);
      clientIds[`${first} ${last}`] = run(
        `INSERT INTO clients (first_name, last_name, rc, email, phone, street, city, psc, branch, status, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        first, last, rc, `${ascii(first)}.${ascii(last)}@example.cz`,
        `+420${phonePrefix}${String(100000 + i * 3571).slice(-6)}`,
        street, city, psc, branch, inactive ? 'inactive' : 'active', userIds[creator], daysAgo(200 - i),
      );
    });
  };
  insertClients(PRAHA, 'praha', 'Praha', '12000', 'poradce', '777');
  insertClients(BRNO, 'brno', 'Brno', '60200', 'poradce.brno', '608');

  const year = new Date().getFullYear();
  let counter = 0;
  const order = (
    client: string, product: string, params: object, status: string, creator: string,
    createdDaysAgo: number, history: [string, string][],
  ) => {
    counter += 1;
    const number = `OBJ-${year}-${String(counter).padStart(6, '0')}`;
    const created = daysAgo(createdDaysAgo, 30);
    const id = run(
      `INSERT INTO orders (number, client_id, product, params, status, branch, created_by, created_at, updated_at, signature_id, signature_strokes)
       VALUES (?, ?, ?, ?, ?, 'praha', ?, ?, ?, ?, ?)`,
      number, clientIds[client], product, JSON.stringify(params), status, userIds[creator], created, created,
      status === 'draft' ? null : `seed-signature-${counter}`,
      status === 'draft' ? null : JSON.stringify(seedSignature(counter)),
    );
    history.forEach(([st, who], i) => {
      run('INSERT INTO order_history (order_id, status, user_id, at) VALUES (?, ?, ?, ?)', id, st, userIds[who], daysAgo(createdDaysAgo, 30 - i * 5));
    });
    if (status === 'completed') {
      run('INSERT INTO documents (client_id, order_id, filename, created_at) VALUES (?, ?, ?, ?)',
        clientIds[client], id, `smlouva-${number}.pdf`, daysAgo(createdDaysAgo, 10));
    }
  };

  const signedPending: [string, string][] = [['draft', 'poradce'], ['awaiting_signature', 'poradce'], ['pending_approval', 'poradce']];
  order('Jan Novák', 'credit_card', { limit: 100000, income: 60000 }, 'pending_approval', 'poradce', 2, signedPending);
  order('Lucie Novotná', 'credit_card', { limit: 75000, income: 40000 }, 'pending_approval', 'poradce', 1, signedPending);
  order('Petr Černý', 'credit_card', { limit: 150000, income: 90000 }, 'pending_approval', 'poradce', 1, signedPending);
  order('Eva Procházková', 'credit_card', { limit: 60000, income: 35000 }, 'pending_approval', 'manazer', 0,
    [['draft', 'manazer'], ['awaiting_signature', 'manazer'], ['pending_approval', 'manazer']]);

  const done: [string, string][] = [['draft', 'poradce'], ['awaiting_signature', 'poradce'], ['completed', 'poradce']];
  order('Tomáš Svoboda', 'current_account', { currency: 'CZK', debitCard: true }, 'completed', 'poradce', 30, done);
  order('Jana Dvořáková', 'savings_account', { deposit: 50000 }, 'completed', 'poradce', 20, done);
  order('Jiří Horák', 'current_account', { currency: 'EUR', debitCard: false }, 'completed', 'poradce', 0, done);
  order('Hana Němcová', 'credit_card', { limit: 30000, income: 30000 }, 'completed', 'poradce', 0, done);

  order('Martin Kučera', 'savings_account', { deposit: 10000 }, 'draft', 'poradce', 3, [['draft', 'poradce']]);
  order('Pavel Marek', 'current_account', { currency: 'CZK', debitCard: false }, 'draft', 'poradce', 1, [['draft', 'poradce']]);

  run('INSERT INTO counters (name, value) VALUES (?, ?)', `orders-${year}`, counter);
}
