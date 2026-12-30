import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ExtensionSettings } from '@/components/roleta/ExtensionSettings';

const { rpc, respond, download } = vi.hoisted(() => ({ rpc: vi.fn(), respond: vi.fn(), download: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/lib/extension/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/extension/download')>()), downloadExtension: download,
}));

const available = { ok: true, enabled: true, extension: 'none', last_seen_at: null };
beforeEach(() => {
  rpc.mockReturnValue({ abortSignal: respond });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('Ajustes → Extensão', () => {
  it('permite baixar e abre as instruções mesmo antes de o servidor responder', () => {
    respond.mockReturnValue(new Promise(() => {}));
    render(<ExtensionSettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Baixar extensão para Chrome' }));
    expect(download).toHaveBeenCalledOnce();
    expect(screen.getByText('Como instalar?').closest('details')).toHaveAttribute('open');
    expect(screen.getByRole('button', { name: 'Gerar e copiar chave' })).toBeDisabled();
  });

  it('recusa um status incompleto sem bloquear o download', async () => {
    respond.mockResolvedValue({ data: { ok: true, mode: { enabled: true } } });
    render(<ExtensionSettings />);
    expect(await screen.findByRole('alert')).toHaveTextContent('resposta sobre a conexão está incompleta');
    expect(screen.getByRole('button', { name: 'Baixar extensão para Chrome' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Gerar e copiar chave' })).toBeDisabled();
  });

  it('não oferece geração quando o servidor nega acesso', async () => {
    respond.mockResolvedValue({ data: { ok: false, error: 'forbidden' }, status: 200 });
    render(<ExtensionSettings />);
    expect(await screen.findByRole('alert')).toHaveTextContent('não tem acesso');
    expect(screen.getByRole('button', { name: 'Gerar e copiar chave' })).toBeDisabled();
  });

  it('consulta, gera e revoga a chave da sessão sem enviar identificador de conta', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    respond.mockResolvedValueOnce({ data: available })
      .mockResolvedValueOnce({ data: { ok: true, key: 'iab_teste' } })
      .mockResolvedValueOnce({ data: { ok: true } });
    render(<ExtensionSettings />);
    expect(await screen.findByText('Extensão não conectada')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Gerar e copiar chave' }));
    expect(await screen.findByLabelText('Chave da extensão')).toHaveValue('iab_teste');
    fireEvent.click(screen.getByRole('button', { name: 'Revogar chave' }));
    expect(await screen.findByText('Chave revogada.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Chave da extensão')).not.toBeInTheDocument();
    expect(rpc.mock.calls).toEqual([
      ['operai_extension_key', { p_action: 'extension_status' }],
      ['operai_extension_key', { p_action: 'extension_create' }],
      ['operai_extension_key', { p_action: 'extension_revoke' }],
    ]);
  });
});
