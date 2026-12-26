/** Pedido de uso único: a próxima tela com leitor já abre a câmera. */
let requestedAt = 0;

export const requestCamera = () => {
  requestedAt = Date.now();
};

export const consumeCameraRequest = () => {
  const valid = Date.now() - requestedAt < 15000;
  requestedAt = 0;
  return valid;
};
