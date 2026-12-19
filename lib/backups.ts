import type Database from 'better-sqlite3';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export function backup(db: Database.Database, folder: string, beforeImport = false) {
  const day = new Date().toISOString().slice(0, 10);
  const target = join(folder, beforeImport ? 'before-import.db' : day + '.db');
  if (!beforeImport && existsSync(target)) return;
  mkdirSync(folder, {recursive:true, mode:0o700});
  const temp = target + '.tmp';
  rmSync(temp,{force:true});
  // VACUUM INTO includes committed WAL pages. Publish only a finished file.
  db.prepare('VACUUM INTO ?').run(temp);
  renameSync(temp,target);
  for (const old of readdirSync(folder).filter(n=>/^\d{4}-\d{2}-\d{2}\.db$/.test(n)).sort().slice(0,-7)) {
    rmSync(join(folder,old));
  }
}

export function startBackups(db:Database.Database,folder:string) {
  function daily() {
    try { backup(db,folder); }
    catch { console.error('Cozy Movie: daily database backup failed'); }
  }
  daily();
  setInterval(daily,3600000).unref();
}
