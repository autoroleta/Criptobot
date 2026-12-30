import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(`${process.cwd()}/src/pages/RoletaLegal.tsx`, 'utf8');

describe('documentos do AutoRoleta', () => {
  it('apresenta os limites do Demo e Real sem promessa de resultado', () => {
    expect(source).toContain('Termos de Uso');
    expect(source).toContain('O modo Demo usa banca virtual');
    expect(source).toContain('não garantem acerto, ganho ou recuperação de perdas');
    expect(source).toContain('A identificação e o contato do responsável legal');
  });

  it('descreve os dados de conta, operação e conexão realmente usados', () => {
    expect(source).toContain('Política de Privacidade');
    expect(source).toContain('solicita nome, telefone, e-mail e senha');
    expect(source).toContain('estado de conexão, saldo confirmado');
    expect(source).toContain('não promete segurança absoluta');
  });
});