// Cada arquivo de teste roda com um diretório de dados próprio, criado antes de
// o módulo db.js ser importado (ele lê SIMULA_DATA_DIR na carga).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function usarBancoTemporario(nome) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `simula-${nome}-`));
  process.env.SIMULA_DATA_DIR = dir;
  process.env.ADMIN_USER = 'admin';
  process.env.ADMIN_PASSWORD = 'senha-de-teste';
  return {
    dir,
    limpar: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

/** Executa `fn` e devolve o erro lançado (falha se nada for lançado). */
export function capturarErro(fn) {
  try {
    fn();
  } catch (err) {
    return err;
  }
  throw new Error('esperava uma exceção, mas nada foi lançado');
}

/** Gerador determinístico, para testar o sorteio sem depender do acaso. */
export function randomFixo(sequencia) {
  let indice = 0;
  return (max) => {
    const valor = sequencia[indice % sequencia.length];
    indice += 1;
    return valor % max;
  };
}
