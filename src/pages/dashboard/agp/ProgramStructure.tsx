/* AGP program structure — targets from the program overview vs what the records show:
   11 centres · 2 peer leaders per centre (22) · 5 community facilitators · 15–20 students per centre. */
import { db, useDb } from '@/store/db';
import { auth } from '@/store/auth';
import { num, uniq } from '@/lib/util';
import { Drawer } from '@/components/ui/Modal';
import { openDialog } from '@/components/ui/dialogs';
import { Badge } from '@/components/ui/display';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { School } from '@/types/models';
import { PROGRAM, agpGirls, agpTargets } from './agpUtil';

const enrolledAt = (id: string) => agpGirls().filter((b) => b.location === id && (b.status === 'Enrolled' || b.status === 'Re-enrolled'));

function openCentres(centres: School[]) {
  const [min, max] = agpTargets().studentsPerCentre;
  openDialog((close) => (
    <Drawer title="AGP centres" subtitle={`${centres.length} centres · CF, peer leaders and enrolled students (target ${min}–${max})`} onClose={close} buttons={[{ label: 'Close', cls: 'btn-primary' }]}>
      <div className="table-wrap">
        <table className="table compact agp-mini">
          <thead><tr><th>Code</th><th>Centre</th><th>Community facilitator</th><th>Peer leaders</th><th className="num">Enrolled</th><th className="num">Sample</th></tr></thead>
          <tbody>
            {centres.map((c) => {
              const list = enrolledAt(c.id);
              const n = list.length;
              return (
                <tr key={c.id}>
                  <td className="agp-roll">{c.code || "—"}</td>
                  <td>{c.name}</td>
                  <td>{c.facilitator || '—'}</td>
                  <td>{c.peerLeaders?.join(', ') || '—'}</td>
                  <td className="num"><span className={n < min || n > max ? 'rate high' : ''}>{num(n)}</span></td>
                  <td className="num">{num(list.filter((b) => b.sample).length)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted agp-hint" style={{ marginTop: 10 }}>CF names, peer leaders and contact numbers are sample data — the registry doesn’t include them yet. “Sample” counts the dummy girls added to reach each centre’s target.</p>
    </Drawer>
  ));
}

export function ProgramStructure() {
  useDb();
  const t = agpTargets();
  const centres = auth.scoped('schools').filter((s) => s.program === PROGRAM);
  const active = centres.filter((c) => c.status === 'Active');
  const peers = centres.reduce((s, c) => s + (c.peerLeaders?.length ?? 0), 0);
  const cfs = uniq(centres.map((c) => c.facilitator).filter(Boolean)).length;
  const enrolled = centres.reduce((s, c) => s + enrolledAt(c.id).length, 0);
  const [min, max] = t.studentsPerCentre;
  const sample = agpGirls().filter((b) => b.sample).length;
  const items: { icon: IconName; label: string; value: string; target: string; ok: boolean }[] = [
    { icon: 'schools', label: 'Centres', value: num(centres.length), target: `target ${t.centres} · ${active.length} active`, ok: centres.length === t.centres },
    { icon: 'users', label: 'Peer leaders', value: num(peers), target: `target ${t.centres * t.peerLeadersPerCentre} (${t.peerLeadersPerCentre} per centre)`, ok: peers === t.centres * t.peerLeadersPerCentre },
    { icon: 'user', label: 'Community facilitators', value: num(cfs), target: `target ${t.facilitators}`, ok: cfs === t.facilitators },
    { icon: 'beneficiaries', label: 'Students enrolled', value: num(enrolled), target: `target ${t.centres * min}–${t.centres * max} · ${sample} sample`, ok: enrolled >= t.centres * min && enrolled <= t.centres * max },
  ];
  return (
    <div className="agp-structure">
      <div className="agp-structure-head">
        <strong>Program structure</strong>
        <span className="muted">{db.program(PROGRAM)?.name} · targets vs records</span>
        <button className="btn btn-ghost btn-sm" onClick={() => openCentres(centres)}><Icon name="schools" />Centres, CFs &amp; peer leaders</button>
      </div>
      <div className="agp-structure-grid">
        {items.map((i) => (
          <div key={i.label} className="agp-structure-item">
            <span className="kpi-icon"><Icon name={i.icon} /></span>
            <div>
              <small>{i.label}</small>
              <b>{i.value}</b>
              <span className="muted">{i.target} {i.ok ? <Badge tone="good">on target</Badge> : <Badge tone="warn">check</Badge>}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
