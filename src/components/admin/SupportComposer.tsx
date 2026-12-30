import { useEffect, useRef, useState } from 'react';
import { Mic, Paperclip, Send, Smile, X, Square, Loader2, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SUPPORT_ACCEPT, WHATSAPP_SUPPORT_ACCEPT, WHATSAPP_SUPPORT_MAX_BYTES, SUPPORT_MAX_BYTES } from '@/lib/supportAttachments';
import { toast } from 'sonner';

const EMOJIS = ['😀','😊','🙂','😉','👍','🙏','👏','🤝','❤️','✅','📌','💬','👋','🎉','👌','💡','📎','⏳','🙌','🚀','😃','😅','🤔','🫡'];
type Props = { channel: string; busy: boolean; progress: string; quick: { id: string; title: string; content: string }[]; onSend: (text: string, files: File[]) => Promise<boolean> };
export function SupportComposer({ channel, busy, progress, quick, onSend }: Props) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [starting, setStarting] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const cancelRecording = useRef(false);
  const alive = useRef(true);
  const sendLock = useRef(false);
  const wa = channel === 'whatsapp';
  const audioSupported = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  const stopTracks = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  useEffect(() => { alive.current = true; return () => { alive.current = false; cancelRecording.current = true; if (recorder.current?.state === 'recording') recorder.current.stop(); stopTracks(); }; }, []);
  useEffect(() => { if (!recording) return; const timer = window.setInterval(() => setSeconds(s => s + 1), 1000); return () => window.clearInterval(timer); }, [recording]);
  const addFiles = (incoming: File[]) => {
    if (busy || recording) return;
    const accepted = incoming.filter(f => {
      const allowed = /^(image|video)\//.test(f.type) || f.type === 'application/pdf' || (wa && f.type.startsWith('audio/'));
      if (!allowed || f.size <= 0) { toast.error(`${f.name}: formato não permitido.`); return false; }
      if (f.size > (wa ? WHATSAPP_SUPPORT_MAX_BYTES : SUPPORT_MAX_BYTES)) { toast.error(`${f.name}: limite de ${wa ? '10' : '50'} MB por arquivo.`); return false; }
      return true;
    });
    setFiles(prev => { if (prev.length + accepted.length > 5) toast.error('Envie no máximo 5 anexos por mensagem.'); return [...prev, ...accepted].slice(0, 5); });
  };
  const send = async () => {
    if (busy || sendLock.current || recording || starting || (!text.trim() && !files.length)) return;
    sendLock.current = true;
    try { if (await onSend(text.trim(), files) && alive.current) { setText(''); setFiles([]); } } finally { sendLock.current = false; }
  };
  const record = async () => {
    if (!audioSupported || starting || busy || files.length >= 5) return;
    setStarting(true); cancelRecording.current = false;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) { media.getTracks().forEach(t => t.stop()); return; }
      stream.current = media;
      const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(media, mime ? { mimeType: mime } : undefined); recorder.current = r;
      const chunks: Blob[] = []; let size = 0;
      r.ondataavailable = e => { size += e.data.size; chunks.push(e.data); if (size > WHATSAPP_SUPPORT_MAX_BYTES && r.state === 'recording') { cancelRecording.current = true; r.stop(); toast.error('Gravação excedeu 10 MB.'); } };
      r.onstop = () => {
        stopTracks(); if (!alive.current) return; setRecording(false);
        if (cancelRecording.current || size > WHATSAPP_SUPPORT_MAX_BYTES) return;
        const blob = new Blob(chunks, { type: r.mimeType || 'audio/webm' });
        const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
        if (blob.size) setFiles(prev => [...prev, new File([blob], `audio-${Date.now()}.${ext}`, { type: blob.type })].slice(0, 5));
      };
      r.onerror = () => { cancelRecording.current = true; stopTracks(); setRecording(false); toast.error('Não foi possível gravar o áudio.'); };
      r.start(1000); setSeconds(0); setRecording(true);
    } catch { stopTracks(); toast.error('Não foi possível acessar o microfone. Confira a permissão do navegador.'); }
    finally { if (alive.current) setStarting(false); }
  };
  return <div className={`shrink-0 border-t border-border bg-card p-3 ${dragging ? 'ring-2 ring-inset ring-primary' : ''}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); addFiles(Array.from(e.dataTransfer.files)); }}>
    {files.length > 0 && <div className="mb-2 max-h-28 space-y-1 overflow-y-auto">{files.map((f, i) => <div key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-md bg-muted/50 px-2 py-1 text-xs"><Paperclip className="h-3 w-3 shrink-0"/><span className="min-w-0 flex-1 truncate">{f.name}</span><span className="text-muted-foreground">{(f.size / 1024 / 1024).toFixed(2)} MB</span><Button title="Remover anexo" aria-label={`Remover ${f.name}`} variant="ghost" size="icon" className="h-6 w-6" disabled={busy} onClick={() => setFiles(p => p.filter((_, j) => j !== i))}><X className="h-3 w-3"/></Button></div>)}</div>}
    {recording ? <div className="flex h-16 items-center gap-3"><Mic className="h-4 w-4 animate-pulse text-destructive"/><span className="flex-1 text-sm tabular-nums">Gravando {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span><Button variant="ghost" onClick={() => { cancelRecording.current = true; recorder.current?.stop(); stopTracks(); }}>Cancelar</Button><Button title="Concluir gravação" onClick={() => recorder.current?.stop()}><Square className="h-4 w-4"/>Concluir</Button></div> : <Textarea aria-label="Mensagem" value={text} disabled={busy || starting} onChange={e => setText(e.target.value)} onPaste={e => { const pasted = Array.from(e.clipboardData.items).filter(i => i.kind === 'file').map(i => i.getAsFile()).filter((f): f is File => !!f); if (pasted.length) { e.preventDefault(); addFiles(pasted); } }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); void send(); } }} placeholder={`Responder ${wa ? 'pelo WhatsApp' : 'ao cliente'}…`} rows={2} className="max-h-32 min-h-[64px] resize-none border-0 bg-transparent p-1 shadow-none focus-visible:ring-0"/>}
    <div className="mt-2 flex items-center gap-1">
      <Popover open={emojiOpen} onOpenChange={setEmojiOpen}><PopoverTrigger asChild><Button title="Emojis" aria-label="Emojis" variant="ghost" size="icon" className="h-8 w-8" disabled={busy || recording}><Smile className="h-4 w-4"/></Button></PopoverTrigger><PopoverContent align="start" className="w-64 p-2"><div className="grid grid-cols-6 gap-1">{EMOJIS.map(e => <Button key={e} variant="ghost" size="icon" onClick={() => { setText(t => t + e); setEmojiOpen(false); }}>{e}</Button>)}</div></PopoverContent></Popover>
      <Button title="Adicionar anexo" aria-label="Adicionar anexo" variant="ghost" size="icon" className="h-8 w-8" disabled={busy || recording} onClick={() => input.current?.click()}><Paperclip className="h-4 w-4"/></Button>
      <input ref={input} type="file" multiple accept={wa ? WHATSAPP_SUPPORT_ACCEPT : SUPPORT_ACCEPT} className="hidden" onChange={e => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }}/>
      {wa && <Button title={audioSupported ? 'Gravar áudio' : 'Gravação indisponível neste navegador'} aria-label="Gravar áudio" variant="ghost" size="icon" className="h-8 w-8" disabled={!audioSupported || busy || recording || starting} onClick={() => void record()}>{starting ? <Loader2 className="h-4 w-4 animate-spin"/> : <Mic className="h-4 w-4"/>}</Button>}
      <Popover open={quickOpen} onOpenChange={setQuickOpen}><PopoverTrigger asChild><Button title="Respostas rápidas" aria-label="Respostas rápidas" variant="ghost" size="sm" className="h-8 gap-1 px-2" disabled={busy || recording}><MessageSquare className="h-4 w-4"/><span className="hidden sm:inline">Respostas rápidas</span></Button></PopoverTrigger><PopoverContent align="start" className="max-h-72 overflow-y-auto p-1">{quick.length ? quick.map(q => <Button key={q.id} variant="ghost" className="h-auto w-full justify-start whitespace-normal text-left" onClick={() => { setText(q.content); setQuickOpen(false); }}>{q.title}</Button>) : <p className="p-3 text-xs text-muted-foreground">Nenhuma resposta cadastrada.</p>}</PopoverContent></Popover>
      <span className="ml-auto truncate text-[11px] text-muted-foreground" role="status">{busy ? progress || 'Enviando…' : wa ? 'Até 10 MB / arquivo' : ''}</span>
      <Button title="Enviar mensagem" aria-label="Enviar mensagem" size="icon" className="h-9 w-9 shrink-0" disabled={busy || recording || starting || (!text.trim() && !files.length)} onClick={() => void send()}>{busy ? <Loader2 className="h-4 w-4 animate-spin"/> : <Send className="h-4 w-4"/>}</Button>
    </div>
  </div>;
}
