import emailjs from 'emailjs-com';

// Tus credenciales (las pondrás después de registrarte)
const SERVICE_ID = 'service_des0a43'; // Reemplazar con el tuyo
const TEMPLATE_ID = 'template_6xne9cr'; // Reemplazar con el tuyo
const PUBLIC_KEY = 'gz1zBXbdiabIiCiD4'; // Reemplazar con el tuyo

// Función para enviar código por email
export const sendRoomCodeEmail = async (userEmail, roomCode) => {
  try {
    const templateParams = {
      to_email: userEmail,
      room_code: roomCode,
      to_name: 'Usuario',
      from_name: 'Nuestro Cine',
      reply_to: 'no-reply@nuestrocine.com'
    };

    const response = await emailjs.send(
      SERVICE_ID,
      TEMPLATE_ID,
      templateParams,
      PUBLIC_KEY
    );

    console.log('✅ Email enviado:', response);
    return { success: true, message: 'Email enviado exitosamente' };
    
  } catch (error) {
    console.error('❌ Error enviando email:', error);
    return { 
      success: false, 
      error: 'No pudimos enviar el email. Copia el código manualmente.' 
    };
  }
};

// Función para validar email
export const isValidEmail = (email) => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};