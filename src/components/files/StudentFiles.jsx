import { useCallback, useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { listFiles, uploadFiles, downloadFile, deleteFile, STUDENT_QUOTA, fmtSize } from '../../services/filesService';
import FileList from './FileList';
import FileDrop from './FileDrop';

/* «Αρχεία» στο «Τα μαθήματά μου»: όσα έστειλε ο Δημήτρης και όσα ανέβασε ο μαθητής */
const StudentFiles = ({ t, language }) => {
  const [files, setFiles] = useState(null);
  const [tab, setTab] = useState('teacher');
  const [pending, setPending] = useState([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);

  const load = useCallback(async () => {
    try { setFiles(await listFiles()); } catch { setFiles([]); setMsg({ kind: 'err', text: t.loadError }); }
  }, [t.loadError]);

  useEffect(() => { load(); }, [load]);

  // Αν έρθει από το email (#files), ανοίγει εδώ
  useEffect(() => {
    if (files && window.location.hash === '#files') document.getElementById('files')?.scrollIntoView({ behavior: 'smooth' });
  }, [files]);

  const fromTeacher = (files || []).filter((f) => f.from_admin);
  const mine = (files || []).filter((f) => !f.from_admin);
  const used = mine.reduce((n, f) => n + f.size_bytes, 0);
  const unseen = fromTeacher.filter((f) => !f.seen_at).length;

  const upload = async () => {
    if (!pending.length) return;
    setMsg(null);
    const res = await uploadFiles({
      files: pending,
      note,
      onStep: (i, name) => setBusy(`${t.uploading} ${i + 1}/${pending.length}: ${name}`),
    });
    setBusy('');
    setPending([]);
    setNote('');
    const parts = [];
    if (res.ok.length) parts.push(t.done(res.ok.length));
    res.failed.forEach((f) => parts.push(`${f.name}: ${t.reasons[f.reason] || t.reasons.error}`));
    setMsg({ kind: res.failed.length ? 'err' : 'ok', text: parts.join('\n') });
    setTab('mine');
    load();
  };

  const download = async (f) => {
    try {
      await downloadFile(f, { markSeen: true });
      if (f.from_admin && !f.seen_at) setFiles((cur) => cur.map((x) => (x.id === f.id ? { ...x, seen_at: new Date().toISOString() } : x)));
    } catch { setMsg({ kind: 'err', text: t.reasons.error }); }
  };

  const remove = async (f) => {
    if (!window.confirm(t.deleteConfirm)) return;
    try { await deleteFile(f); setFiles((cur) => cur.filter((x) => x.id !== f.id)); } catch { setMsg({ kind: 'err', text: t.reasons.error }); }
  };

  const labels = { download: t.download, delete: t.delete, isNew: t.isNew };

  return (
    <section className="files" id="files" aria-labelledby="files-title">
      <h2 id="files-title" className="my-h">{t.title}</h2>
      <p className="files-intro">{t.intro}</p>

      <div className="files-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'teacher'} className={tab === 'teacher' ? 'is-active' : ''} onClick={() => setTab('teacher')}>
          {t.fromTeacher} ({fromTeacher.length}){unseen > 0 && <em className="files-badge">{unseen} {t.isNew}</em>}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'is-active' : ''} onClick={() => setTab('mine')}>
          {t.mine} ({mine.length})
        </button>
      </div>

      {files === null ? <p className="files-empty">…</p> : tab === 'teacher' ? (
        <FileList files={fromTeacher} lang={language} labels={labels} empty={t.emptyTeacher}
          onDownload={download} isNew={(f) => !f.seen_at} />
      ) : (
        <FileList files={mine} lang={language} labels={labels} empty={t.emptyMine}
          onDownload={download} onDelete={remove} canDelete={() => true} />
      )}

      <div className="files-upload">
        <FileDrop files={pending} setFiles={setPending} labels={t} disabled={!!busy} />
        {pending.length > 0 && (
          <>
            <textarea className="files-note" rows={2} maxLength={500} value={note} placeholder={t.notePh}
              onChange={(e) => setNote(e.target.value)} disabled={!!busy} />
            <button type="button" className="btn-primary files-send" onClick={upload} disabled={!!busy}>
              <Upload size={16} /> {busy ? '…' : `${t.upload} (${pending.length})`}
            </button>
          </>
        )}
        {busy && <p className="files-msg" role="status">{busy}</p>}
        {msg && <p className={`files-msg files-msg--${msg.kind}`} role="status">{msg.text}</p>}
        <div className="files-quota" aria-label={`${t.used} ${fmtSize(used)} ${t.of} 150 MB`}>
          <div className="files-quota__bar"><span style={{ width: `${Math.min(100, (used / STUDENT_QUOTA) * 100)}%` }} /></div>
          <small>{t.used} {used ? fmtSize(used) : '0 MB'} {t.of} 150 MB · {t.limits}</small>
        </div>
      </div>
    </section>
  );
};

export default StudentFiles;
