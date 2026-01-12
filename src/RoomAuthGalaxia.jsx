// src/RoomAuthGalaxia.jsx
import React, { useState, useEffect } from 'react';
import { 
  Heart, Film, Sparkles, Mail, Key, Lock, 
  Copy, Check, Send, Users, Star, Moon, X,
  ArrowRight, Shield, Ticket, Video
} from 'lucide-react';
import { auth } from './firebase';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { 
  createRoom, 
  joinRoom, 
  isValidRoomCode, 
  formatRoomCode,
  saveRoomToLocalStorage,
  loadRoomFromLocalStorage 
} from './roomService';
import { sendRoomCodeEmail, isValidEmail } from './emailService';

function RoomAuthGalaxia({ onRoomJoin }) {
  // Estados principales
  const [roomCode, setRoomCode] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  
  // Estados para crear cuenta
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // Estados para feedback
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatedCode, setGeneratedCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  
  // Verificar si hay sala guardada al cargar
  useEffect(() => {
    const savedRoom = loadRoomFromLocalStorage();
    if (savedRoom && savedRoom.roomCode) {
      setRoomCode(savedRoom.roomCode);
    }
  }, []);
  
  // ===================== FUNCIONES PRINCIPALES =====================
  
  // Manejar ingreso con código
  const handleJoinRoom = async (e) => {
    e?.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    
    if (!roomCode.trim()) {
      setError('Por favor ingresa un código de sala');
      setLoading(false);
      return;
    }
    
    if (!isValidRoomCode(roomCode)) {
      setError('Formato inválido. Ejemplo: AB12CD');
      setLoading(false);
      return;
    }
    
    try {
      const result = await joinRoom(roomCode);
      
      if (!result.success) {
        setError(result.error);
        setLoading(false);
        return;
      }
      
      // Guardar en localStorage
      saveRoomToLocalStorage(roomCode, result.roomData);
      
      // Redirigir a App principal
      if (onRoomJoin) {
        onRoomJoin(roomCode, result.roomData);
      }
      
    } catch (error) {
      console.error('Error uniéndose a sala:', error);
      setError('Error al unirse. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };
  
  // Manejar creación de cuenta y sala
  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    // Validaciones
    if (!isValidEmail(email)) {
      setError('Email inválido');
      return;
    }
    
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }
    
    setLoading(true);
    
    try {
      // 1. Crear usuario en Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth, 
        email, 
        password
      );
      
      // 2. Crear sala con el email
      const roomResult = await createRoom(email);
      
      if (!roomResult.success) {
        setError(roomResult.error);
        setLoading(false);
        return;
      }
      
      // 3. Guardar en localStorage
      saveRoomToLocalStorage(roomResult.roomCode, roomResult.roomData);
      
      // 4. Mostrar código generado
      setGeneratedCode(roomResult.roomCode);
      setShowCreateModal(false);
      setShowCodeModal(true);
      setSuccess('¡Cuenta y sala creadas exitosamente!');
      
    } catch (error) {
      console.error('Error creando cuenta:', error);
      
      if (error.code === 'auth/email-already-in-use') {
        setError('Este email ya está registrado');
      } else if (error.code === 'auth/invalid-email') {
        setError('Email inválido');
      } else {
        setError('Error al crear cuenta. Intenta de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };
  
  // Enviar código por email
  const handleSendEmail = async () => {
    if (!email || !generatedCode) return;
    
    setSendingEmail(true);
    setError('');
    
    try {
      const result = await sendRoomCodeEmail(email, generatedCode);
      
      if (result.success) {
        setEmailSent(true);
        setSuccess('¡Email enviado! Revisa tu bandeja de entrada.');
      } else {
        setError(result.error);
      }
    } catch (error) {
      console.error('Error enviando email:', error);
      setError('Error al enviar email. Copia el código manualmente.');
    } finally {
      setSendingEmail(false);
    }
  };
  
  // Copiar código al portapapeles
  const handleCopyCode = () => {
    if (!generatedCode) return;
    
    navigator.clipboard.writeText(generatedCode)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(err => {
        console.error('Error copiando código:', err);
      });
  };
  
  // Cerrar modal y volver al input
  const handleCloseCodeModal = () => {
    setShowCodeModal(false);
    setRoomCode(generatedCode); // Autocompletar el código
  };
  
  // ===================== COMPONENTES RENDERIZADOS =====================
  
  // Modal para crear cuenta
  const renderCreateModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl">
      <div 
        className="absolute inset-0 bg-black/80"
        onClick={() => setShowCreateModal(false)}
      />
      
      <div className="relative w-full max-w-md bg-gradient-to-br from-gray-900/90 to-purple-900/60 backdrop-blur-2xl rounded-3xl border border-pink-500/30 shadow-2xl animate-scale-in">
        {/* Header */}
        <div className="p-6 border-b border-cyan-500/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-r from-pink-500/20 to-rose-500/20 rounded-xl">
                <Heart className="w-6 h-6 text-pink-400" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Crear Nuestra Sala</h3>
                <p className="text-sm text-gray-400">Para momentos especiales juntos</p>
              </div>
            </div>
            <button
              onClick={() => setShowCreateModal(false)}
              className="p-2 hover:bg-gray-800/50 rounded-xl transition"
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>
          </div>
        </div>
        
        {/* Formulario */}
        <form onSubmit={handleCreateAccount} className="p-6 space-y-5">
          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Correo Electrónico
              </div>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tupareja@email.com"
              className="w-full bg-gray-800/50 text-white placeholder-gray-500 px-4 py-3.5 rounded-xl border border-cyan-500/20 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50"
              required
            />
          </div>
          
          {/* Contraseña */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                Contraseña
              </div>
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full bg-gray-800/50 text-white placeholder-gray-500 px-4 py-3.5 rounded-xl border border-cyan-500/20 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50"
              required
            />
          </div>
          
          {/* Confirmar Contraseña */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Confirmar Contraseña
              </div>
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repite tu contraseña"
              className="w-full bg-gray-800/50 text-white placeholder-gray-500 px-4 py-3.5 rounded-xl border border-cyan-500/20 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50"
              required
            />
          </div>
          
          {/* Botón */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 py-4 rounded-xl font-bold text-lg shadow-lg hover:shadow-[0_0_30px_rgba(236,72,153,0.5)] transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-6"
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                <span>Creando Sala...</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <Heart className="w-5 h-5" />
                <span>Crear Nuestra Sala 💕</span>
              </div>
            )}
          </button>
        </form>
        
        {/* Footer */}
        <div className="px-6 pb-6">
          <div className="text-center text-sm text-gray-500">
            <p>Al crear una cuenta aceptas nuestro compromiso de privacidad</p>
            <p className="mt-1 text-xs">Solo para parejas • Máximo 2 personas por sala</p>
          </div>
        </div>
      </div>
    </div>
  );
  
  // Modal para mostrar código
  const renderCodeModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl">
      <div 
        className="absolute inset-0 bg-black/80"
        onClick={handleCloseCodeModal}
      />
      
      <div className="relative w-full max-w-md bg-gradient-to-br from-gray-900/90 to-purple-900/60 backdrop-blur-2xl rounded-3xl border border-cyan-500/30 shadow-2xl animate-scale-in">
        {/* Header */}
        <div className="p-6 border-b border-cyan-500/20">
          <div className="text-center">
            <div className="inline-flex p-3 bg-gradient-to-r from-green-500/20 to-emerald-500/20 rounded-2xl mb-4">
              <Check className="w-8 h-8 text-green-400" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">¡Sala Creada!</h3>
            <p className="text-gray-300">Tu código único está listo</p>
          </div>
        </div>
        
        {/* Código */}
        <div className="p-6">
          <div className="mb-6">
            <p className="text-sm text-gray-400 mb-3 text-center">Código de Sala</p>
            <div className="flex items-center justify-center gap-3">
              <div className="bg-gray-900/80 px-6 py-4 rounded-xl border-2 border-dashed border-cyan-500/30">
                <span className="text-4xl font-bold tracking-widest bg-gradient-to-r from-cyan-300 to-pink-300 bg-clip-text text-transparent">
                  {generatedCode}
                </span>
              </div>
              <button
                onClick={handleCopyCode}
                className="p-3 bg-gray-800/50 hover:bg-gray-800/80 rounded-xl border border-gray-700/50 transition-all"
                title="Copiar código"
              >
                {copied ? (
                  <Check className="w-6 h-6 text-green-400" />
                ) : (
                  <Copy className="w-6 h-6 text-gray-400" />
                )}
              </button>
            </div>
          </div>
          
          {/* Botones de acción */}
          <div className="space-y-3">
            <button
              onClick={handleSendEmail}
              disabled={sendingEmail || emailSent}
              className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 py-3.5 rounded-xl font-semibold shadow-lg hover:shadow-[0_0_20px_rgba(6,182,212,0.5)] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {sendingEmail ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  <span>Enviando...</span>
                </>
              ) : emailSent ? (
                <>
                  <Check className="w-5 h-5" />
                  <span>Email Enviado ✓</span>
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  <span>Enviar Código por Email</span>
                </>
              )}
            </button>
            
            <button
              onClick={handleCloseCodeModal}
              className="w-full bg-gray-800/50 hover:bg-gray-800/80 py-3.5 rounded-xl font-semibold border border-gray-700/50 transition-all"
            >
              Cerrar y Usar Código
            </button>
          </div>
          
          {/* Instrucciones */}
          <div className="mt-6 p-4 bg-gray-900/50 rounded-xl border border-cyan-500/10">
            <p className="text-sm text-gray-300 font-semibold mb-2">📋 Instrucciones:</p>
            <ol className="text-xs text-gray-400 space-y-1 pl-4 list-decimal">
              <li>Comparte este código con tu pareja</li>
              <li>Ambos ingresan el mismo código</li>
              <li>¡Listo! Tendrán películas sincronizadas</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
  
  // ===================== RENDER PRINCIPAL =====================
  
  return (
    <>
      {/* Fondo Galaxia */}
      <div className="fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-[#0a0a1a] via-[#1e1b4b] to-[#0a0a1a]">
        {/* Estrellas */}
        <div className="absolute inset-0">
          {[...Array(50)].map((_, i) => (
            <div
              key={i}
              className="absolute w-[1px] h-[1px] bg-white rounded-full animate-pulse"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 5}s`,
                opacity: Math.random() * 0.5 + 0.1,
              }}
            />
          ))}
        </div>
        
        {/* Nebulosa */}
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-r from-purple-500/10 to-pink-500/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 rounded-full blur-3xl"></div>
      </div>
      
      {/* Contenido Principal */}
      <div className="min-h-screen text-white p-4 flex items-center justify-center">
        <div className="max-w-md w-full">
          {/* Contenedor Glassmorphism */}
          <div className="bg-gradient-to-br from-gray-900/70 to-purple-900/40 backdrop-blur-2xl rounded-3xl p-8 shadow-2xl border border-cyan-500/20">
            {/* Logo y Título */}
            <div className="text-center mb-10">
              <div className="flex items-center justify-center gap-3 mb-6">
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-pink-500 to-rose-500 rounded-full blur-xl opacity-30"></div>
                  <Heart className="w-14 h-14 text-pink-400 relative z-10" />
                </div>
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full blur-xl opacity-30"></div>
                  <Film className="w-14 h-14 text-cyan-300 relative z-10" />
                </div>
              </div>
              
              <h1 className="text-4xl font-bold mb-3">
                <span className="bg-gradient-to-r from-cyan-300 via-pink-300 to-purple-300 bg-clip-text text-transparent">
                  Nuestro Cine Íntimo
                </span>
              </h1>
              <p className="text-gray-300 text-lg">Donde cada película es un recuerdo juntos</p>
              <div className="flex items-center justify-center gap-2 mt-3 text-sm text-cyan-300">
                <Sparkles className="w-4 h-4" />
                <span>Para parejas • Películas sincronizadas</span>
                <Sparkles className="w-4 h-4" />
              </div>
            </div>
            
            {/* Input de Código */}
            <form onSubmit={handleJoinRoom} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Key className="w-5 h-5 text-cyan-400" />
                    <span>Código de Sala</span>
                  </div>
                  <span className="text-xs text-gray-500">Ejemplo: AB12CD • Máximo 2 personas</span>
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-3.5">
                    <div className="relative">
                      <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full blur-sm opacity-30"></div>
                      <Ticket className="w-6 h-6 text-cyan-300 relative z-10" />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={roomCode}
                    onChange={(e) => {
                      const value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                      if (value.length <= 6) {
                        setRoomCode(value);
                      }
                    }}
                    placeholder="Ingresa código (ej: AB12CD)"
                    className="w-full bg-gray-800/50 text-white placeholder-gray-500 pl-12 pr-4 py-4 rounded-xl border border-cyan-500/20 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/30 text-center tracking-widest text-xl font-bold transition-all"
                    maxLength={6}
                    required
                  />
                </div>
                
                {roomCode && isValidRoomCode(roomCode) && (
                  <div className="flex items-center gap-2 text-sm text-green-400 mt-2 ml-1">
                    <Check className="w-4 h-4" />
                    <span>Formato válido: {formatRoomCode(roomCode)}</span>
                  </div>
                )}
              </div>
              
              {/* Botón Ingresar */}
              <button
                type="submit"
                disabled={loading || !isValidRoomCode(roomCode)}
                className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 py-4 rounded-xl font-bold text-lg shadow-lg hover:shadow-[0_0_30px_rgba(6,182,212,0.5)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                    <span>Ingresando...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2">
                    <ArrowRight className="w-5 h-5" />
                    <span>Ingresar a la Sala</span>
                  </div>
                )}
              </button>
            </form>
            
            {/* Separador */}
            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-700/50"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-gradient-to-br from-gray-900/70 to-purple-900/40 text-gray-400">
                  ¿Primera vez aquí?
                </span>
              </div>
            </div>
            
            {/* Botón Crear Cuenta */}
            <button
              onClick={() => setShowCreateModal(true)}
              className="w-full bg-gradient-to-r from-pink-600/20 to-purple-600/20 hover:from-pink-700/30 hover:to-purple-700/30 py-4 rounded-xl font-bold text-lg border-2 border-dashed border-pink-500/30 hover:border-pink-500/50 transition-all group"
            >
              <div className="flex items-center justify-center gap-2">
                <Heart className="w-5 h-5 text-pink-400 group-hover:scale-110 transition" />
                <span className="bg-gradient-to-r from-pink-300 to-purple-300 bg-clip-text text-transparent">
                  Crear Cuenta y Sala
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-2">Email + Contraseña • Código generado automáticamente</p>
            </button>
            
            {/* Mensajes de error/éxito */}
            {error && (
              <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl animate-shake">
                <p className="text-red-300 text-center">{error}</p>
              </div>
            )}
            
            {success && (
              <div className="mt-6 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                <p className="text-green-300 text-center">{success}</p>
              </div>
            )}
            
            {/* Footer info */}
            <div className="mt-8 pt-6 border-t border-gray-700/30">
              <div className="text-center text-sm text-gray-500">
                <div className="flex items-center justify-center gap-4 mb-3">
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    Sala para 2
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Video className="w-3 h-3" />
                    Películas sincronizadas
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Star className="w-3 h-3" />
                    Momentos únicos
                  </span>
                </div>
                <p>Tu sala se guardará automáticamente en este dispositivo</p>
              </div>
            </div>
          </div>
          
          {/* Copyright */}
          <div className="text-center mt-6 text-xs text-gray-600">
            <p>Hecho con 💖 para parejas que aman el cine</p>
          </div>
        </div>
      </div>
      
      {/* Modales */}
      {showCreateModal && renderCreateModal()}
      {showCodeModal && renderCodeModal()}
    </>
  );
}

export default RoomAuthGalaxia;