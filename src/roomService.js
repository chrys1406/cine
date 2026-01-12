// src/roomService.js
import { db } from './firebase';
import { 
  collection, 
  addDoc, 
  getDoc, 
  setDoc, 
  doc, 
  query, 
  where, 
  getDocs,
  serverTimestamp,
  updateDoc,
  deleteDoc,
  writeBatch
} from "firebase/firestore";

// ==============================================
// GENERACIÓN DE CÓDIGOS DE SALA
// ==============================================

// Generar código único: 2 letras + 2 números + 2 letras (ej: "AB12CD")
export const generateRoomCode = () => {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // Sin I, O para evitar confusión
  const numbers = '0123456789';
  
  const getRandomLetters = (count) => {
    let result = '';
    for (let i = 0; i < count; i++) {
      result += letters.charAt(Math.floor(Math.random() * letters.length));
    }
    return result;
  };
  
  const getRandomNumbers = (count) => {
    let result = '';
    for (let i = 0; i < count; i++) {
      result += numbers.charAt(Math.floor(Math.random() * numbers.length));
    }
    return result;
  };
  
  return getRandomLetters(2) + getRandomNumbers(2) + getRandomLetters(2);
};

// Verificar formato válido de código
export const isValidRoomCode = (code) => {
  return /^[A-Z]{2}\d{2}[A-Z]{2}$/.test(code.toUpperCase());
};

// Formatear código (mayúsculas, sin espacios)
export const formatRoomCode = (code) => {
  return code.toUpperCase().replace(/\s/g, '');
};

// ==============================================
// VERIFICACIÓN DE SALAS
// ==============================================

// Verificar si una sala existe
export const checkRoomExists = async (roomCode) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    const roomRef = doc(db, "rooms", formattedCode);
    const roomSnap = await getDoc(roomRef);
    return roomSnap.exists();
  } catch (error) {
    console.error("Error verificando sala:", error);
    return false;
  }
};

// Verificar si una sala está llena (máximo 2 personas)
export const checkRoomIsFull = async (roomCode) => {
  try {
    const roomInfo = await getRoomInfo(roomCode);
    if (!roomInfo.success) return true;
    
    return roomInfo.roomData.participants >= 2;
  } catch (error) {
    console.error("Error verificando capacidad de sala:", error);
    return true;
  }
};

// ==============================================
// GESTIÓN DE SALAS
// ==============================================

// Crear nueva sala
export const createRoom = async (creatorEmail) => {
  try {
    // Validar email
    if (!creatorEmail || !creatorEmail.includes('@')) {
      return {
        success: false,
        error: "Por favor ingresa un email válido"
      };
    }
    
    let roomCode;
    let codeIsUnique = false;
    let attempts = 0;
    
    // Generar código único (máximo 10 intentos)
    while (!codeIsUnique && attempts < 10) {
      roomCode = generateRoomCode();
      codeIsUnique = !(await checkRoomExists(roomCode));
      attempts++;
    }
    
    if (!codeIsUnique) {
      return {
        success: false,
        error: "No se pudo generar un código único. Intenta de nuevo."
      };
    }
    
    // Datos de la sala
    const roomData = {
      roomId: roomCode,
      creatorEmail: creatorEmail,
      createdAt: serverTimestamp(),
      lastAccess: serverTimestamp(),
      participants: 1, // Solo el creador inicialmente
      status: "active",
      movieCount: 0
    };
    
    // Crear sala en Firestore
    const roomRef = doc(db, "rooms", roomCode);
    await setDoc(roomRef, roomData);
    
    console.log("✅ Sala creada:", roomCode, "para:", creatorEmail);
    
    return {
      success: true,
      roomCode: roomCode,
      roomData: roomData
    };
    
  } catch (error) {
    console.error("❌ Error creando sala:", error);
    return {
      success: false,
      error: error.message || "Error al crear sala. Intenta de nuevo."
    };
  }
};

// Unirse a sala existente
export const joinRoom = async (roomCode) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    
    // Validar formato
    if (!isValidRoomCode(formattedCode)) {
      return {
        success: false,
        error: "Formato de código inválido. Debe ser: 2 letras, 2 números, 2 letras (ej: AB12CD)"
      };
    }
    
    // Verificar que la sala exista
    const roomExists = await checkRoomExists(formattedCode);
    if (!roomExists) {
      return {
        success: false,
        error: "Sala no encontrada. Verifica el código."
      };
    }
    
    // Verificar que no esté llena
    const isFull = await checkRoomIsFull(formattedCode);
    if (isFull) {
      return {
        success: false,
        error: "Esta sala ya está completa (máximo 2 personas)."
      };
    }
    
    // Obtener datos actuales de la sala
    const roomRef = doc(db, "rooms", formattedCode);
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data();
    
    // Actualizar contador de participantes
    await updateDoc(roomRef, {
      participants: roomData.participants + 1,
      lastAccess: serverTimestamp()
    });
    
    console.log("✅ Usuario unido a sala:", formattedCode);
    
    return {
      success: true,
      roomCode: formattedCode,
      roomData: {
        ...roomData,
        participants: roomData.participants + 1
      }
    };
    
  } catch (error) {
    console.error("❌ Error uniéndose a sala:", error);
    return {
      success: false,
      error: error.message || "Error al unirse a la sala. Intenta de nuevo."
    };
  }
};

// Obtener información de una sala
export const getRoomInfo = async (roomCode) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    const roomRef = doc(db, "rooms", formattedCode);
    const roomSnap = await getDoc(roomRef);
    
    if (!roomSnap.exists()) {
      return {
        success: false,
        error: "Sala no encontrada"
      };
    }
    
    return {
      success: true,
      roomCode: formattedCode,
      roomData: roomSnap.data()
    };
    
  } catch (error) {
    console.error("❌ Error obteniendo información de sala:", error);
    return {
      success: false,
      error: error.message || "Error al obtener información de la sala"
    };
  }
};

// Recuperar sala por email del creador
export const recoverRoomByEmail = async (email) => {
  try {
    if (!email || !email.includes('@')) {
      return {
        success: false,
        error: "Por favor ingresa un email válido"
      };
    }
    
    const roomsRef = collection(db, "rooms");
    const q = query(roomsRef, where("creatorEmail", "==", email));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      return {
        success: false,
        error: "No se encontró ninguna sala con este email"
      };
    }
    
    // Debería haber solo una sala por email
    const roomDoc = querySnapshot.docs[0];
    
    return {
      success: true,
      roomCode: roomDoc.id,
      roomData: roomDoc.data()
    };
    
  } catch (error) {
    console.error("❌ Error recuperando sala:", error);
    return {
      success: false,
      error: error.message || "Error al recuperar sala"
    };
  }
};

// ==============================================
// GESTIÓN DE PELÍCULAS POR SALA
// ==============================================

// Cargar películas de una sala
export const loadMoviesFromRoom = async (roomCode) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    const moviesRef = collection(db, "movies");
    const q = query(moviesRef, where("roomId", "==", formattedCode));
    const querySnapshot = await getDocs(q);
    
    const movies = [];
    querySnapshot.forEach((doc) => {
      movies.push({
        firestoreId: doc.id,
        ...doc.data()
      });
    });
    
    // Ordenar por fecha de agregado (más reciente primero)
    movies.sort((a, b) => {
      const dateA = a.addedDate ? new Date(a.addedDate) : new Date(0);
      const dateB = b.addedDate ? new Date(b.addedDate) : new Date(0);
      return dateB - dateA;
    });
    
    console.log(`✅ Cargadas ${movies.length} películas de sala: ${formattedCode}`);
    
    return {
      success: true,
      movies: movies
    };
    
  } catch (error) {
    console.error("❌ Error cargando películas de sala:", error);
    return {
      success: false,
      error: error.message || "Error al cargar películas"
    };
  }
};

// Agregar película a una sala
export const addMovieToRoom = async (roomCode, movieData) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    
    // Verificar que la sala exista
    const roomExists = await checkRoomExists(formattedCode);
    if (!roomExists) {
      return {
        success: false,
        error: "La sala ya no existe"
      };
    }
    
    const movieWithRoom = {
      ...movieData,
      roomId: formattedCode,
      addedDate: serverTimestamp(),
      watched: false
    };
    
    const docRef = await addDoc(collection(db, "movies"), movieWithRoom);
    
    // Actualizar contador de películas en la sala
    const roomRef = doc(db, "rooms", formattedCode);
    const roomSnap = await getDoc(roomRef);
    const roomData = roomSnap.data();
    
    await updateDoc(roomRef, {
      movieCount: (roomData.movieCount || 0) + 1,
      lastAccess: serverTimestamp()
    });
    
    console.log("✅ Película agregada a sala:", formattedCode, "ID:", movieData.id);
    
    return {
      success: true,
      movieId: docRef.id
    };
    
  } catch (error) {
    console.error("❌ Error agregando película:", error);
    return {
      success: false,
      error: error.message || "Error al agregar película"
    };
  }
};

// Actualizar película (marcar como vista/actualizar datos)
export const updateMovieInRoom = async (movieId, updates) => {
  try {
    const movieRef = doc(db, "movies", movieId);
    await updateDoc(movieRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
    
    console.log("✅ Película actualizada:", movieId);
    
    return { 
      success: true,
      movieId: movieId
    };
    
  } catch (error) {
    console.error("❌ Error actualizando película:", error);
    return {
      success: false,
      error: error.message || "Error al actualizar película"
    };
  }
};

// Eliminar película de sala
export const deleteMovieFromRoom = async (movieId, roomCode) => {
  try {
    const movieRef = doc(db, "movies", movieId);
    await deleteDoc(movieRef);
    
    // Actualizar contador de películas en la sala
    const roomRef = doc(db, "rooms", formatRoomCode(roomCode));
    const roomSnap = await getDoc(roomRef);
    
    if (roomSnap.exists()) {
      const roomData = roomSnap.data();
      await updateDoc(roomRef, {
        movieCount: Math.max(0, (roomData.movieCount || 1) - 1),
        lastAccess: serverTimestamp()
      });
    }
    
    console.log("✅ Película eliminada:", movieId);
    
    return { success: true };
    
  } catch (error) {
    console.error("❌ Error eliminando película:", error);
    return {
      success: false,
      error: error.message || "Error al eliminar película"
    };
  }
};

// Eliminar todas las películas de una sala (para limpieza)
export const deleteAllMoviesFromRoom = async (roomCode) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    const moviesRef = collection(db, "movies");
    const q = query(moviesRef, where("roomId", "==", formattedCode));
    const querySnapshot = await getDocs(q);
    
    const batch = writeBatch(db);
    querySnapshot.forEach((doc) => {
      batch.delete(doc.ref);
    });
    
    await batch.commit();
    
    // Reiniciar contador de películas en la sala
    const roomRef = doc(db, "rooms", formattedCode);
    await updateDoc(roomRef, {
      movieCount: 0,
      lastAccess: serverTimestamp()
    });
    
    console.log(`✅ Todas las películas eliminadas de sala: ${formattedCode}`);
    
    return { success: true };
    
  } catch (error) {
    console.error("❌ Error eliminando películas de sala:", error);
    return {
      success: false,
      error: error.message || "Error al eliminar películas"
    };
  }
};

// ==============================================
// ADMINISTRACIÓN DE SALAS
// ==============================================

// Salir de una sala (reducir contador de participantes)
export const leaveRoom = async (roomCode) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    const roomRef = doc(db, "rooms", formattedCode);
    const roomSnap = await getDoc(roomRef);
    
    if (!roomSnap.exists()) {
      return { success: true }; // La sala ya no existe
    }
    
    const roomData = roomSnap.data();
    
    if (roomData.participants > 1) {
      // Solo reducir contador si hay más de 1 participante
      await updateDoc(roomRef, {
        participants: roomData.participants - 1,
        lastAccess: serverTimestamp()
      });
    } else {
      // Si solo queda 1 participante, eliminar la sala
      await deleteRoom(formattedCode, roomData.creatorEmail);
    }
    
    console.log("✅ Usuario salió de sala:", formattedCode);
    
    return { success: true };
    
  } catch (error) {
    console.error("❌ Error saliendo de sala:", error);
    return {
      success: false,
      error: error.message || "Error al salir de la sala"
    };
  }
};

// Eliminar sala completamente (solo para el creador)
export const deleteRoom = async (roomCode, creatorEmail) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    const roomRef = doc(db, "rooms", formattedCode);
    const roomSnap = await getDoc(roomRef);
    
    if (!roomSnap.exists()) {
      return { success: true }; // La sala ya no existe
    }
    
    const roomData = roomSnap.data();
    
    // Verificar que quien elimina sea el creador
    if (roomData.creatorEmail !== creatorEmail) {
      return {
        success: false,
        error: "Solo el creador de la sala puede eliminarla"
      };
    }
    
    // Primero eliminar todas las películas de la sala
    await deleteAllMoviesFromRoom(formattedCode);
    
    // Luego eliminar la sala
    await deleteDoc(roomRef);
    
    console.log("✅ Sala eliminada:", formattedCode);
    
    return { success: true };
    
  } catch (error) {
    console.error("❌ Error eliminando sala:", error);
    return {
      success: false,
      error: error.message || "Error al eliminar sala"
    };
  }
};

// ==============================================
// UTILIDADES
// ==============================================

// Guardar sala en localStorage para persistencia
export const saveRoomToLocalStorage = (roomCode, roomData = null) => {
  try {
    const roomInfo = {
      roomCode: formatRoomCode(roomCode),
      lastAccessed: new Date().toISOString(),
      ...(roomData && { roomData })
    };
    
    localStorage.setItem('cinemaRoom', JSON.stringify(roomInfo));
    console.log("✅ Sala guardada en localStorage:", roomInfo.roomCode);
    
    return true;
  } catch (error) {
    console.error("❌ Error guardando sala en localStorage:", error);
    return false;
  }
};

// Cargar sala desde localStorage
export const loadRoomFromLocalStorage = () => {
  try {
    const savedRoom = localStorage.getItem('cinemaRoom');
    if (!savedRoom) return null;
    
    const roomInfo = JSON.parse(savedRoom);
    
    // Verificar que la información no sea muy antigua (opcional)
    const lastAccessed = new Date(roomInfo.lastAccessed);
    const daysSinceLastAccess = (new Date() - lastAccessed) / (1000 * 60 * 60 * 24);
    
    if (daysSinceLastAccess > 30) {
      // Si pasó más de 30 días, limpiar
      localStorage.removeItem('cinemaRoom');
      return null;
    }
    
    console.log("✅ Sala cargada desde localStorage:", roomInfo.roomCode);
    return roomInfo;
  } catch (error) {
    console.error("❌ Error cargando sala desde localStorage:", error);
    return null;
  }
};

// Limpiar sala de localStorage
export const clearRoomFromLocalStorage = () => {
  try {
    localStorage.removeItem('cinemaRoom');
    console.log("✅ Sala eliminada de localStorage");
    return true;
  } catch (error) {
    console.error("❌ Error limpiando sala de localStorage:", error);
    return false;
  }
};

// Verificar acceso a sala (combinación de todas las verificaciones)
export const validateRoomAccess = async (roomCode) => {
  try {
    const formattedCode = formatRoomCode(roomCode);
    
    // 1. Verificar formato
    if (!isValidRoomCode(formattedCode)) {
      return {
        success: false,
        error: "Formato de código inválido"
      };
    }
    
    // 2. Verificar que exista
    const roomExists = await checkRoomExists(formattedCode);
    if (!roomExists) {
      return {
        success: false,
        error: "Sala no encontrada"
      };
    }
    
    // 3. Verificar que no esté llena
    const isFull = await checkRoomIsFull(formattedCode);
    if (isFull) {
      return {
        success: false,
        error: "Sala completa"
      };
    }
    
    // 4. Obtener información completa
    const roomInfo = await getRoomInfo(formattedCode);
    
    return {
      success: true,
      roomCode: formattedCode,
      roomData: roomInfo.roomData
    };
    
  } catch (error) {
    console.error("❌ Error validando acceso a sala:", error);
    return {
      success: false,
      error: error.message || "Error al validar sala"
    };
  }
};