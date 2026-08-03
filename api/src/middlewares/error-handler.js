import { AppError } from '../errors/app-error.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  // Los errores controlados ya conocen su código y su estado HTTP.
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
      },
    });
  }

  // Cualquier otro error es inesperado, así que no exponemos sus detalles al cliente.
  console.error(error);

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Ha ocurrido un error interno.',
    },
  });
}
