import React, { useState, useEffect } from 'react';
import { Film, Search, Trash2, Check, Dice5, Play, X, Heart, Sparkles, ChevronDown, ChevronLeft, ChevronRight, Star, Calendar, Clock, Tv, LogOut } from 'lucide-react';

// Imports de Firebase
import { auth, db } from './firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, addDoc, getDocs, updateDoc, deleteDoc, doc, query, where } from 'firebase/firestore';
import RoomAuthGalaxia from './RoomAuthGalaxia';
import { loadRoomFromLocalStorage, clearRoomFromLocalStorage } from './roomService';

const TMDB_API_KEY = '7ece833e6548614afaa72a359d2294b1';
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';
const YOUTUBE_BASE = 'https://www.youtube.com/watch?v=';

// Géneros con colores neón románticos
const GENRES = [
  { id: 27, name: 'Terror', emoji: '😱', color: 'from-purple-600 to-rose-600', neon: 'hover:shadow-[0_0_15px_#ff00ff]' },
  { id: 28, name: 'Acción', emoji: '💥', color: 'from-cyan-500 to-blue-500', neon: 'hover:shadow-[0_0_15px_#00ffff]' },
  { id: 35, name: 'Comedia', emoji: '😂', color: 'from-yellow-400 to-green-400', neon: 'hover:shadow-[0_0_15px_#ffff00]' },
  { id: 10749, name: 'Romance', emoji: '💕', color: 'from-pink-500 to-rose-500', neon: 'hover:shadow-[0_0_15px_#ff69b4]' },
  { id: 14, name: 'Fantasía', emoji: '🔮', color: 'from-purple-500 to-indigo-500', neon: 'hover:shadow-[0_0_15px_#dda0dd]' },
  { id: 878, name: 'Ciencia Ficción', emoji: '🚀', color: 'from-blue-400 to-cyan-400', neon: 'hover:shadow-[0_0_15px_#00ccff]' },
  { id: 16, name: 'Animación', emoji: '🎨', color: 'from-green-400 to-teal-400', neon: 'hover:shadow-[0_0_15px_#00ffaa]' },
  { id: 53, name: 'Suspenso', emoji: '😰', color: 'from-gray-600 to-purple-800', neon: 'hover:shadow-[0_0_15px_#8a2be2]' },
];

// IDs de proveedores de streaming para México
const STREAMING_PROVIDERS = [8, 119, 337, 531, 350, 283, 384, 39];

function App() {
  // Estados de autenticación
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [roomId, setRoomId] = useState(null);
  const [roomInfo, setRoomInfo] = useState(null);
  // Estados principales
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [movies, setMovies] = useState([]);
  const [filter, setFilter] = useState('all');
  const [isSearching, setIsSearching] = useState(false);
  const [showNewReleases, setShowNewReleases] = useState(false);
  const [newReleases, setNewReleases] = useState([]);
  
  // Estados para modales
  const [showModal, setShowModal] = useState(false);
  const [modalContent, setModalContent] = useState({ title: '', message: '', type: '' });
  const [movieToDelete, setMovieToDelete] = useState(null);

  // Estados para géneros
  const [showGenreModal, setShowGenreModal] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState(null);
  const [genreMovies, setGenreMovies] = useState([]);
  const [isLoadingGenre, setIsLoadingGenre] = useState(false);
  const [genreCurrentPage, setGenreCurrentPage] = useState(1);
  const [canLoadMoreGenre, setCanLoadMoreGenre] = useState(true);
  const [genreError, setGenreError] = useState(null);

  // Estados para estrenos
  const [releasesCurrentPage, setReleasesCurrentPage] = useState(1);
  const [isLoadingReleases, setIsLoadingReleases] = useState(false);
  const [canLoadMoreReleases, setCanLoadMoreReleases] = useState(true);
  const [releasesError, setReleasesError] = useState(null);

  // Estados para carrusel
  const [carouselMovies, setCarouselMovies] = useState([]);
  const [currentCarouselIndex, setCurrentCarouselIndex] = useState(0);
  const [isLoadingCarousel, setIsLoadingCarousel] = useState(true);

  // ==============================================
  // DECLARACIÓN DE FUNCIONES - AHORA ANTES DE useEffect
  // ==============================================

  // Función para mostrar mensajes modales
  const showModalMessage = (title, message, type) => {
    setModalContent({ title, message, type });
    setShowModal(true);
  };

  // Función para cerrar sesión
// Cambia la función handleLogout COMPLETA por:
const handleLogout = async () => {
  try {
    await signOut(auth);
    setMovies([]);
    setRoomId(null);                     // AÑADE
    setRoomInfo(null);                   // AÑADE
    clearRoomFromLocalStorage();         // AÑADE
    showModalMessage('¡Hasta pronto!', 'Sesión cerrada exitosamente 👋💕', 'success');
  } catch (error) {
    console.error('Error al cerrar sesión:', error);
    showModalMessage('Error', 'No pudimos cerrar sesión 😢', 'error');
  }
};
// Agrega JUSTO DESPUÉS de handleLogout:
const handleRoomJoin = (roomCode, roomData) => {
  console.log('✅ Sala unida:', roomCode);
  setRoomId(roomCode);
  setRoomInfo(roomData);
  if (user) {
    loadMoviesFromRoom(roomCode);
  }
};

  // Función para cargar películas desde Firestore
  const loadMoviesFromFirestore = async (userId) => {
    try {
      const moviesRef = collection(db, 'movies');
      const q = query(moviesRef, where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      
      const loadedMovies = [];
      querySnapshot.forEach((docSnapshot) => {
        loadedMovies.push({
          firestoreId: docSnapshot.id,
          ...docSnapshot.data()
        });
      });
      
      setMovies(loadedMovies);
    } catch (error) {
      console.error('Error cargando películas:', error);
      showModalMessage('Error', 'No pudimos cargar tus películas 😢', 'error');
    }
  };

  // Función para obtener películas para el carrusel
  const fetchCarouselMovies = async () => {
    setIsLoadingCarousel(true);
    try {
      const today = new Date();
      const twoMonthsAgo = new Date(today.setMonth(today.getMonth() - 2));
      const dateString = twoMonthsAgo.toISOString().split('T')[0];

      const randomPage = Math.floor(Math.random() * 5) + 1;

      const response = await fetch(
        `${TMDB_BASE_URL}/discover/movie?api_key=${TMDB_API_KEY}&language=es-MX&sort_by=release_date.desc&release_date.gte=${dateString}&with_watch_providers=${STREAMING_PROVIDERS.join('|')}&watch_region=MX&page=${randomPage}`
      );
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      const shuffled = data.results.sort(() => 0.5 - Math.random());
      
      const selectedMovies = [];
      
      for (const movie of shuffled.slice(0, 8)) {
        try {
          const providersResponse = await fetch(
            `${TMDB_BASE_URL}/movie/${movie.id}/watch/providers?api_key=${TMDB_API_KEY}`
          );
          const providersData = await providersResponse.json();
          
          if (providersData.results && providersData.results.MX) {
            const mxProviders = providersData.results.MX;
            const allProviders = [
              ...(mxProviders.flatrate || []),
              ...(mxProviders.rent || []),
              ...(mxProviders.buy || [])
            ];
            
            if (allProviders.length > 0) {
              const uniqueProviders = Array.from(
                new Map(allProviders.map(p => [p.provider_id, p])).values()
              );
              
              selectedMovies.push({
                ...movie,
                providers: uniqueProviders.map(p => ({
                  id: p.provider_id,
                  name: p.provider_name,
                  logo: `https://image.tmdb.org/t/p/original${p.logo_path}`
                }))
              });
            }
          }
        } catch (error) {
          console.error(`Error obteniendo providers para ${movie.title}:`, error);
        }
        
        if (selectedMovies.length >= 5) break;
      }
      
      setCarouselMovies(selectedMovies.slice(0, 5));
    } catch (error) {
      console.error('Error obteniendo películas para carrusel:', error);
    }
    setIsLoadingCarousel(false);
  };

  const nextCarouselSlide = () => {
    setCurrentCarouselIndex((prev) => 
      prev === carouselMovies.length - 1 ? 0 : prev + 1
    );
  };

  const prevCarouselSlide = () => {
    setCurrentCarouselIndex((prev) => 
      prev === 0 ? carouselMovies.length - 1 : prev - 1
    );
  };

  const searchMovies = async () => {
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    try {
      const response = await fetch(
        `${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(searchQuery)}&language=es-MX`
      );
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      setSearchResults(data.results.slice(0, 5));
    } catch (error) {
      console.error('Error buscando películas:', error);
      showModalMessage('Error', 'No pudimos buscar películas. Verifica tu conexión 😢', 'error');
    }
    setIsSearching(false);
  };

  // Función para obtener películas por género
  const fetchMoviesByGenre = async (genre, loadMore = false) => {
    if (!loadMore) {
      setSelectedGenre(genre);
      setGenreMovies([]);
      setGenreCurrentPage(1);
      setCanLoadMoreGenre(true);
      setShowGenreModal(true);
      setGenreError(null);
    }

    const pageToFetch = loadMore ? genreCurrentPage : 1;
    
    if (pageToFetch > 10) {
      setCanLoadMoreGenre(false);
      return;
    }

    setIsLoadingGenre(true);

    try {
      const response = await fetch(
        `${TMDB_BASE_URL}/discover/movie?api_key=${TMDB_API_KEY}&with_genres=${genre.id}&language=es-MX&sort_by=popularity.desc&page=${pageToFetch}`
      );
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data.results || data.results.length === 0) {
        setGenreError('No se encontraron películas en esta categoría');
        setCanLoadMoreGenre(false);
        setIsLoadingGenre(false);
        return;
      }
      
      const moviesWithProviders = [];
      let processedCount = 0;
      
      for (const movie of data.results) {
        if (moviesWithProviders.length >= 10) break;
        
        try {
          const providersResponse = await fetch(
            `${TMDB_BASE_URL}/movie/${movie.id}/watch/providers?api_key=${TMDB_API_KEY}`
          );
          
          if (!providersResponse.ok) continue;
          
          const providersData = await providersResponse.json();
          
          if (providersData.results && providersData.results.MX) {
            const mxProviders = providersData.results.MX;
            const allProviders = [
              ...(mxProviders.flatrate || []),
              ...(mxProviders.rent || []),
              ...(mxProviders.buy || [])
            ];
            
            const uniqueProviders = allProviders.length > 0 ? 
              Array.from(new Map(allProviders.map(p => [p.provider_id, p])).values()) : [];
              
            moviesWithProviders.push({
              ...movie,
              providers: uniqueProviders.map(p => ({
                id: p.provider_id,
                name: p.provider_name,
                logo: `https://image.tmdb.org/t/p/original${p.logo_path}`
              }))
            });
          } else {
            moviesWithProviders.push({
              ...movie,
              providers: []
            });
          }
        } catch (error) {
          console.error(`Error obteniendo providers para ${movie.title}:`, error);
          moviesWithProviders.push({
            ...movie,
            providers: []
          });
        }
        
        processedCount++;
        if (processedCount >= 20) break;
      }
      
      if (loadMore) {
        setGenreMovies(prev => [...prev, ...moviesWithProviders]);
      } else {
        setGenreMovies(moviesWithProviders);
      }

      setGenreCurrentPage(pageToFetch + 1);
      
      if (moviesWithProviders.length === 0) {
        setGenreError('No hay películas disponibles para esta categoría');
        setCanLoadMoreGenre(false);
      } else if (moviesWithProviders.length < 10 || pageToFetch >= 10) {
        setCanLoadMoreGenre(false);
      }
    } catch (error) {
      console.error('Error obteniendo películas por género:', error);
      setGenreError('Error al cargar películas. Intenta de nuevo.');
      showModalMessage('Error', 'No pudimos cargar las películas 😢', 'error');
    }
    
    setIsLoadingGenre(false);
  };
    // CORREGIDO: Función para abrir y cargar nuevos estrenos
  const handleOpenNewReleases = async () => {
    setShowNewReleases(true);
    setReleasesCurrentPage(1);
    setNewReleases([]);
    setCanLoadMoreReleases(true);
    setReleasesError(null);
    
    // Llamar a la función para cargar la primera página
    await fetchNewReleases(false);
  };

  // Función para obtener nuevos estrenos en streaming
  const fetchNewReleases = async (loadMore = false) => {
    const pageToFetch = loadMore ? releasesCurrentPage : 1;
    
    // Máximo 50 películas (5 páginas × 10)
    if (pageToFetch > 5) {
      setCanLoadMoreReleases(false);
      return;
    }

    setIsLoadingReleases(true);

    try {
      const today = new Date();
      const twoMonthsAgo = new Date(today.setMonth(today.getMonth() - 2));
      const dateString = twoMonthsAgo.toISOString().split('T')[0];

      const response = await fetch(
        `${TMDB_BASE_URL}/discover/movie?api_key=${TMDB_API_KEY}&language=es-MX&sort_by=release_date.desc&release_date.gte=${dateString}&with_watch_providers=${STREAMING_PROVIDERS.join('|')}&watch_region=MX&page=${pageToFetch}`
      );
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data.results || data.results.length === 0) {
        setReleasesError('No se encontraron estrenos disponibles');
        setCanLoadMoreReleases(false);
        setIsLoadingReleases(false);
        return;
      }
      
      const moviesWithProviders = [];
      let processedCount = 0;
      
      for (const movie of data.results) {
        if (moviesWithProviders.length >= 10) break;
        
        try {
          const providersResponse = await fetch(
            `${TMDB_BASE_URL}/movie/${movie.id}/watch/providers?api_key=${TMDB_API_KEY}`
          );
          
          if (!providersResponse.ok) continue;
          
          const providersData = await providersResponse.json();
          
          if (providersData.results && providersData.results.MX) {
            const mxProviders = providersData.results.MX;
            const allProviders = [
              ...(mxProviders.flatrate || []),
              ...(mxProviders.rent || []),
              ...(mxProviders.buy || [])
            ];
            
            if (allProviders.length > 0) {
              const uniqueProviders = Array.from(
                new Map(allProviders.map(p => [p.provider_id, p])).values()
              );
              
              moviesWithProviders.push({
                ...movie,
                providers: uniqueProviders.map(p => ({
                  id: p.provider_id,
                  name: p.provider_name,
                  logo: `https://image.tmdb.org/t/p/original${p.logo_path}`
                }))
              });
            } else {
              moviesWithProviders.push({
                ...movie,
                providers: []
              });
            }
          } else {
            moviesWithProviders.push({
              ...movie,
              providers: []
            });
          }
        } catch (error) {
          console.error(`Error obteniendo providers para ${movie.title}:`, error);
          moviesWithProviders.push({
            ...movie,
            providers: []
          });
        }
        
        processedCount++;
        if (processedCount >= 15) break;
      }
      
      if (loadMore) {
        setNewReleases(prev => [...prev, ...moviesWithProviders]);
      } else {
        setNewReleases(moviesWithProviders);
      }

      setReleasesCurrentPage(pageToFetch + 1);
      
      if (moviesWithProviders.length === 0) {
        setReleasesError('No hay estrenos disponibles en streaming');
        setCanLoadMoreReleases(false);
      } else if (moviesWithProviders.length < 10 || pageToFetch >= 5) {
        setCanLoadMoreReleases(false);
      }
    } catch (error) {
      console.error('Error obteniendo estrenos:', error);
      setReleasesError('Error al cargar estrenos. Intenta de nuevo.');
      showModalMessage('Error', 'No pudimos cargar los estrenos 😢', 'error');
    }
    
    setIsLoadingReleases(false);
  };

  // Función para agregar película (MODIFICADA CON FIRESTORE)
  const addMovie = async (movie) => {
    if (movies.find(m => m.id === movie.id)) {
      showModalMessage('¡Ups!', '¡Esta peli ya está en su lista de películas! 🎬💕', 'info');
      return;
    }

    let trailerKey = null;
    try {
      const videosResponse = await fetch(
        `${TMDB_BASE_URL}/movie/${movie.id}/videos?api_key=${TMDB_API_KEY}&language=es-MX`
      );
      const videosData = await videosResponse.json();
      const trailer = videosData.results.find(
        video => video.type === 'Trailer' && video.site === 'YouTube'
      );
      if (trailer) {
        trailerKey = trailer.key;
      }
    } catch (error) {
      console.error('Error obteniendo trailer:', error);
    }

    let providers = movie.providers || [];
    if (providers.length === 0) {
      try {
        const providersResponse = await fetch(
          `${TMDB_BASE_URL}/movie/${movie.id}/watch/providers?api_key=${TMDB_API_KEY}`
        );
        const providersData = await providersResponse.json();
        
        if (providersData.results && providersData.results.MX) {
          const mxProviders = providersData.results.MX;
          const allProviders = [
            ...(mxProviders.flatrate || []),
            ...(mxProviders.rent || []),
            ...(mxProviders.buy || [])
          ];
          
          const uniqueProviders = Array.from(
            new Map(allProviders.map(p => [p.provider_id, p])).values()
          );
          
          providers = uniqueProviders.map(p => ({
            id: p.provider_id,
            name: p.provider_name,
            logo: `https://image.tmdb.org/t/p/original${p.logo_path}`
          }));
        }
      } catch (error) {
        console.error('Error obteniendo plataformas:', error);
      }
    }

    const newMovie = {
      id: movie.id,
      title: movie.title,
      poster: movie.poster_path ? `${TMDB_IMAGE_BASE}${movie.poster_path}` : null,
      rating: movie.vote_average,
      year: movie.release_date?.split('-')[0] || 'N/A',
      overview: movie.overview,
      watched: false,
      addedDate: new Date().toISOString(),
      trailerKey: trailerKey,
      providers: providers,
      userId: user.uid
    };

    try {
      const docRef = await addDoc(collection(db, 'movies'), newMovie);
      
      setMovies([...movies, { ...newMovie, firestoreId: docRef.id }]);
      
      setSearchQuery('');
      setSearchResults([]);
      showModalMessage('¡Agregada!', `"${movie.title}" fue agregada a su lista 💕🎬`, 'success');
    } catch (error) {
      console.error('Error guardando película:', error);
      showModalMessage('Error', 'No pudimos guardar la película 😢', 'error');
    }
  };

  // Función para marcar como vista (MODIFICADA CON FIRESTORE)
  const toggleWatched = async (movieId) => {
    const movie = movies.find(m => m.id === movieId);
    if (!movie || !movie.firestoreId) return;

    try {
      const movieRef = doc(db, 'movies', movie.firestoreId);
      await updateDoc(movieRef, {
        watched: !movie.watched
      });
      
      setMovies(movies.map(m => 
        m.id === movieId ? { ...m, watched: !m.watched } : m
      ));
    } catch (error) {
      console.error('Error actualizando película:', error);
      showModalMessage('Error', 'No pudimos actualizar la película 😢', 'error');
    }
  };

  const confirmDelete = (id, title) => {
    setMovieToDelete({ id, title });
    showModalMessage('Confirmar', `¿Seguro que quieren eliminar "${title}"? 🗑️`, 'confirm');
  };

  // Función para eliminar película (MODIFICADA CON FIRESTORE)
  const deleteMovie = async () => {
    if (!movieToDelete) return;
    
    const movie = movies.find(m => m.id === movieToDelete.id);
    if (!movie || !movie.firestoreId) return;

    try {
      await deleteDoc(doc(db, 'movies', movie.firestoreId));
      
      setMovies(movies.filter(m => m.id !== movieToDelete.id));
      
      setShowModal(false);
      setMovieToDelete(null);
    } catch (error) {
      console.error('Error eliminando película:', error);
      showModalMessage('Error', 'No pudimos eliminar la película 😢', 'error');
    }
  };

  const pickRandomMovie = () => {
    const pendingMovies = movies.filter(m => !m.watched);
    if (pendingMovies.length === 0) {
      showModalMessage('Ups...', '¡No hay pelis pendientes! Agreguen algunas primero 🎬💕', 'info');
      return;
    }
    const randomMovie = pendingMovies[Math.floor(Math.random() * pendingMovies.length)];
    showModalMessage('¡Les tocó!', `Esta noche vean: "${randomMovie.title}" 🎲💕`, 'random');
  };

  // Variables calculadas
  const filteredMovies = movies.filter(movie => {
    if (filter === 'pending') return !movie.watched;
    if (filter === 'watched') return movie.watched;
    return true;
  });

  const pendingCount = movies.filter(m => !m.watched).length;
  const watchedCount = movies.filter(m => m.watched).length;

  // ==============================================
  // useEffect - AHORA DESPUÉS de todas las funciones
  // ==============================================

  // useEffect para monitorear autenticación
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, []);

  // Cargar películas cuando el usuario cambia
  useEffect(() => {
    if (user) {
      loadMoviesFromFirestore(user.uid);
    } else {
      setMovies([]);
    }
  }, [user]);

  // Cargar estrenos para el carrusel al iniciar - CORREGIDO: fetchCarouselMovies ya está declarada
  useEffect(() => {
    fetchCarouselMovies();
  }, []);

  // Auto-play del carrusel
  useEffect(() => {
    if (carouselMovies.length > 0) {
      const interval = setInterval(() => {
        setCurrentCarouselIndex((prev) => 
          prev === carouselMovies.length - 1 ? 0 : prev + 1
        );
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [carouselMovies]);

  // Pantalla de carga mientras verifica autenticación
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-purple-950 to-gray-900 text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-20 w-20 border-4 border-cyan-500 border-t-transparent mx-auto mb-6"></div>
          <p className="text-2xl text-cyan-300">Cargando tu cine mágico...</p>
        </div>
      </div>
    );
  }

  // Si no hay usuario logueado, mostrar pantalla de login
  if (!user) {
    return <Auth />;
  }
    return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-purple-950 to-gray-900 text-white p-4 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* Header neón romántico CON BOTÓN DE LOGOUT */}
        <div className="py-10 text-center relative">
          {/* Botón de logout en la esquina superior derecha */}
          <div className="absolute top-0 right-0 z-20">
            <button
              onClick={handleLogout}
              className="bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 px-6 py-3 rounded-full font-semibold flex items-center gap-2 shadow-lg hover:shadow-[0_0_25px_#ff3333] transition-all"
            >
              <LogOut size={20} />
              Cerrar Sesión
            </button>
          </div>

          {/* Mostrar email del usuario */}
          <div className="mb-4">
            <p className="text-sm text-cyan-300">
              👤 {user.email}
            </p>
          </div>

          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-pink-500/10 to-transparent blur-xl"></div>
          <h1 className="text-5xl font-bold mb-4 relative z-10">
            <span className="bg-gradient-to-r from-pink-400 via-rose-400 to-purple-400 bg-clip-text text-transparent">
              Nuestro Cine 💖
            </span>
          </h1>
          <p className="text-xl text-cyan-200 mb-6 font-light">
            Para ver Juntitos💕
          </p>
          <div className="flex items-center justify-center gap-8 text-lg">
            <span className="flex items-center gap-2 text-pink-300">
              <Clock className="w-5 h-5" />
              {pendingCount} por ver
            </span>
            <span className="flex items-center gap-2 text-cyan-300">
              <Check className="w-5 h-5" />
              {watchedCount} vistas
            </span>
            {/* CORREGIDO: Botón Nuevos Estrenos usa handleOpenNewReleases */}
            <button
              onClick={handleOpenNewReleases}
              className="bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 px-6 py-3 rounded-full font-semibold flex items-center gap-2 shadow-lg hover:shadow-[0_0_25px_#ff00ff] transition-all group relative z-10 cursor-pointer"
            >
              <Tv className="group-hover:animate-pulse" />
              Nuevos Estrenos
            </button>
          </div>
        </div>

        {/* Carrusel neón */}
        <div className="mb-12 bg-gradient-to-br from-gray-900/80 to-gray-950/80 backdrop-blur-xl rounded-3xl overflow-hidden shadow-2xl border border-cyan-500/20">
          <div className="p-6 bg-gradient-to-r from-pink-900/30 to-purple-900/30 border-b border-pink-500/20">
            <h2 className="text-2xl font-bold flex items-center gap-3">
              <Sparkles className="text-yellow-400 animate-pulse" />
              <span className="bg-gradient-to-r from-cyan-300 to-pink-300 bg-clip-text text-transparent">
                Estrenos Destacados
              </span>
            </h2>
          </div>
          
          {isLoadingCarousel ? (
            <div className="h-[500px] flex flex-col items-center justify-center">
              <div className="animate-spin rounded-full h-20 w-20 border-4 border-cyan-500 border-t-transparent mb-4"></div>
              <p className="text-cyan-300">Cargando estrenos mágicos...</p>
            </div>
          ) : carouselMovies.length > 0 ? (
            <div className="relative h-[500px] group">
              {carouselMovies.map((movie, index) => (
                <div
                  key={movie.id}
                  className={`absolute inset-0 transition-all duration-1000 ${
                    index === currentCarouselIndex 
                      ? 'opacity-100 scale-100' 
                      : 'opacity-0 scale-105'
                  }`}
                >
                  <div className="relative h-full">
                    {movie.backdrop_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/original${movie.backdrop_path}`}
                        alt={movie.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-purple-900/50 to-pink-900/50"></div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent"></div>
                    
                    <div className="absolute bottom-0 left-0 right-0 p-10">
                      <div className="max-w-3xl">
                        <h3 className="text-5xl font-bold mb-4 bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
                          {movie.title}
                        </h3>
                        <div className="flex items-center gap-6 mb-4">
                          <span className="flex items-center gap-2 text-yellow-300 text-lg">
                            <Star className="fill-yellow-400" />
                            {movie.vote_average.toFixed(1)}
                          </span>
                          <span className="flex items-center gap-2 text-cyan-300">
                            <Calendar />
                            {movie.release_date?.split('-')[0]}
                          </span>
                        </div>
                        <p className="text-lg mb-6 text-gray-200 line-clamp-2">
                          {movie.overview}
                        </p>
                        
                        {movie.providers && movie.providers.length > 0 && (
                          <div className="flex items-center gap-3 mb-6">
                            <span className="text-sm text-gray-400">Disponible en:</span>
                            <div className="flex gap-2">
                              {movie.providers.slice(0, 5).map((provider) => (
                                <img
                                  key={provider.id}
                                  src={provider.logo}
                                  alt={provider.name}
                                  title={provider.name}
                                  className="w-12 h-12 rounded-xl object-cover shadow-lg border border-cyan-500/30 hover:scale-110 transition"
                                />
                              ))}
                            </div>
                          </div>
                        )}
                        
                        <button
                          onClick={() => addMovie(movie)}
                          className="bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 px-8 py-4 rounded-xl font-semibold text-lg shadow-lg hover:shadow-[0_0_30px_#ff00ff] transition-all flex items-center gap-3 group"
                        >
                          <Heart className="group-hover:scale-110 transition" />
                          Agregar a Nuestra Colección
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <button
                onClick={prevCarouselSlide}
                className="absolute left-6 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 p-4 rounded-full backdrop-blur-sm border border-cyan-500/30 hover:border-cyan-500/60 opacity-0 group-hover:opacity-100 transition-all"
              >
                <ChevronLeft size={28} className="text-cyan-300" />
              </button>
              <button
                onClick={nextCarouselSlide}
                className="absolute right-6 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 p-4 rounded-full backdrop-blur-sm border border-cyan-500/30 hover:border-cyan-500/60 opacity-0 group-hover:opacity-100 transition-all"
              >
                <ChevronRight size={28} className="text-cyan-300" />
              </button>

              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-3">
                {carouselMovies.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentCarouselIndex(index)}
                    className={`transition-all rounded-full ${
                      index === currentCarouselIndex
                        ? 'w-10 h-2 bg-gradient-to-r from-pink-500 to-cyan-500'
                        : 'w-2 h-2 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[500px] flex flex-col items-center justify-center">
              <Film size={64} className="text-gray-600 mb-4" />
              <p className="text-gray-400">No pudimos cargar los estrenos 😢</p>
              <button 
                onClick={fetchCarouselMovies}
                className="mt-4 px-4 py-2 bg-gradient-to-r from-gray-700 to-gray-800 rounded-lg hover:from-gray-600 hover:to-gray-700"
              >
                Reintentar
              </button>
            </div>
          )}
        </div>

        {/* Géneros con efectos neón */}
        <div className="mb-12 bg-gradient-to-br from-gray-900/60 to-gray-950/60 backdrop-blur-xl rounded-3xl p-8 shadow-2xl border border-pink-500/20">
          <h2 className="text-2xl font-bold mb-8 flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-r from-cyan-500 to-pink-500 rounded-lg flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="bg-gradient-to-r from-cyan-300 to-pink-300 bg-clip-text text-transparent">
              Explorar por Género
            </span>
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {GENRES.map((genre) => (
              <button
                key={genre.id}
                onClick={() => fetchMoviesByGenre(genre, false)}
                className={`bg-gradient-to-r ${genre.color} hover:scale-105 transition-all duration-300 py-5 px-6 rounded-2xl font-semibold shadow-lg flex flex-col items-center justify-center gap-3 ${genre.neon} hover:shadow-xl`}
              >
                <span className="text-4xl">{genre.emoji}</span>
                <span className="text-lg font-bold">{genre.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Buscador neón */}
        <div className="bg-gradient-to-br from-gray-900/60 to-gray-950/60 backdrop-blur-xl rounded-3xl p-8 mb-12 shadow-2xl border border-cyan-500/20">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-4 text-cyan-300" size={24} />
              <input
                type="text"
                placeholder="Buscar película por nombre... ✨"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && searchMovies()}
                className="w-full bg-gray-900/70 text-white placeholder-gray-400 pl-12 pr-6 py-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:shadow-[0_0_20px_#00ffff] border border-cyan-500/20"
              />
            </div>
            <button
              onClick={searchMovies}
              disabled={isSearching}
              className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 px-8 py-4 rounded-xl font-semibold disabled:opacity-50 shadow-lg hover:shadow-[0_0_25px_#00ffff] transition-all"
            >
              {isSearching ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                  Buscando...
                </div>
              ) : (
                'Buscar'
              )}
            </button>
          </div>

          {searchResults.length > 0 && (
            <div className="mt-6 space-y-3">
              <p className="text-cyan-300 text-sm font-semibold mb-3">Resultados de búsqueda:</p>
              {searchResults.map((movie) => (
                <div
                  key={movie.id}
                  className="bg-gradient-to-r from-gray-800/50 to-gray-900/50 backdrop-blur-sm p-4 rounded-xl flex items-center justify-between hover:from-gray-800/70 hover:to-gray-900/70 transition-all border border-cyan-500/10 hover:border-cyan-500/30"
                >
                  <div className="flex items-center gap-4">
                    {movie.poster_path && (
                      <img
                        src={`${TMDB_IMAGE_BASE}${movie.poster_path}`}
                        alt={movie.title}
                        className="w-16 h-20 object-cover rounded-lg shadow-md"
                      />
                    )}
                    <div>
                      <p className="font-bold text-lg">{movie.title}</p>
                      <p className="text-sm text-gray-400 flex items-center gap-3 mt-1">
                        <span>{movie.release_date?.split('-')[0] || 'N/A'}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Star className="w-3 h-3 fill-yellow-500" />
                          {movie.vote_average.toFixed(1)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => addMovie(movie)}
                    className="bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 px-5 py-2.5 rounded-lg font-semibold shadow-lg hover:shadow-[0_0_15px_#ff69b4] transition-all"
                  >
                    Agregar +
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Filtros y botón random */}
        <div className="flex items-center justify-between mb-10 gap-6 flex-wrap">
          <div className="flex gap-3 flex-wrap">
            <button
              onClick={() => setFilter('all')}
              className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                filter === 'all' 
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-500 shadow-lg shadow-cyan-500/30' 
                  : 'bg-gray-800/50 hover:bg-gray-800/80 border border-cyan-500/10'
              }`}
            >
              Todas ({movies.length})
            </button>
            <button
              onClick={() => setFilter('pending')}
              className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                filter === 'pending' 
                  ? 'bg-gradient-to-r from-pink-500 to-rose-500 shadow-lg shadow-pink-500/30' 
                  : 'bg-gray-800/50 hover:bg-gray-800/80 border border-pink-500/10'
              }`}
            >
              Por Ver ({pendingCount})
            </button>
            <button
              onClick={() => setFilter('watched')}
              className={`px-6 py-3 rounded-xl font-semibold transition-all ${
                filter === 'watched' 
                  ? 'bg-gradient-to-r from-green-500 to-emerald-500 shadow-lg shadow-green-500/30' 
                  : 'bg-gray-800/50 hover:bg-gray-800/80 border border-green-500/10'
              }`}
            >
              Vistas ({watchedCount})
            </button>
          </div>
          <button
            onClick={pickRandomMovie}
            className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 px-6 py-3 rounded-xl font-semibold flex items-center gap-3 shadow-lg hover:shadow-[0_0_25px_#ff00ff] transition-all group"
          >
            <Dice5 className="group-hover:rotate-90 transition" />
            ¡Sorpréndenos! 🎲
          </button>
        </div>

        {/* Lista de películas */}
        {filteredMovies.length === 0 ? (
          <div className="text-center py-20 bg-gradient-to-br from-gray-900/40 to-gray-950/40 backdrop-blur-xl rounded-3xl border border-cyan-500/10">
            <Heart size={80} className="mx-auto mb-6 text-pink-500 animate-pulse" />
            <p className="text-3xl font-bold text-gray-300 mb-4">¡Su lista está vacía!</p>
            <p className="text-gray-400 text-lg mb-8">Encuentren películas y comiencen su aventura cinematográfica juntos 💕🎬</p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={handleOpenNewReleases}
                className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 px-6 py-3 rounded-xl font-semibold"
              >
                Ver Estrenos
              </button>
              <button
                onClick={() => document.querySelector('input').focus()}
                className="bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 px-6 py-3 rounded-xl font-semibold"
              >
                Buscar Películas
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredMovies.map((movie) => (
              <div
                key={movie.id}
                className="bg-gradient-to-br from-gray-900/70 to-gray-950/70 backdrop-blur-xl rounded-2xl overflow-hidden shadow-2xl border border-cyan-500/20 hover:border-pink-500/40 transition-all duration-500 group hover:scale-105 hover:shadow-[0_0_40px_rgba(255,0,255,0.3)]"
              >
                {movie.watched && (
                  <div className="absolute top-5 right-5 z-10 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-5 py-2.5 rounded-full font-bold shadow-lg shadow-green-500/30 flex items-center gap-2">
                    <Check size={20} />
                    VISTA
                  </div>
                )}

                <div className="relative h-72 overflow-hidden">
                  {movie.poster ? (
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = 'https://via.placeholder.com/500x750/1a1a2e/ffffff?text=Sin+Imagen';
                      }}
                      className={`w-full h-full object-cover transition duration-500 ${movie.watched ? 'opacity-70' : ''}`}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-gray-800 to-black flex items-center justify-center">
                      <Film size={64} className="text-gray-600" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
                </div>

                <div className="p-6">
                  <h3 className="font-bold text-xl mb-3 line-clamp-1 group-hover:text-cyan-300 transition">
                    {movie.title}
                  </h3>
                  <div className="flex items-center gap-3 text-sm text-gray-400 mb-3">
                    <span>{movie.year}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Star className="w-4 h-4 fill-yellow-500" />
                      {movie.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-gray-300 line-clamp-2 mb-6">
                    {movie.overview || 'Sin descripción disponible'}
                  </p>

                  <div className="space-y-4">
                    {movie.trailerKey && (
                      <a
                        href={`${YOUTUBE_BASE}${movie.trailerKey}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 shadow-lg hover:shadow-[0_0_20px_#ff3333] transition"
                      >
                        <Play size={18} />
                        Ver Tráiler
                      </a>
                    )}
                    
                    <div className="flex gap-3">
                      <button
                        onClick={() => toggleWatched(movie.id)}
                        className={`flex-1 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 shadow-lg transition-all ${
                          movie.watched
                            ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 hover:shadow-[0_0_15px_#00ff88]'
                            : 'bg-gray-800/50 hover:bg-gray-800/80 border border-green-500/20'
                        }`}
                      >
                        <Check size={18} />
                        {movie.watched ? '✓ Vista' : 'Marcar vista'}
                      </button>
                      <button
                        onClick={() => confirmDelete(movie.id, movie.title)}
                        className="bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 px-4 rounded-xl shadow-lg hover:shadow-[0_0_15px_#ff3333] transition-all"
                        title="Eliminar"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>

                    {movie.providers && movie.providers.length > 0 && (
                      <div className="mt-5 pt-5 border-t border-cyan-500/20">
                        <p className="text-sm text-cyan-300 mb-3 font-semibold">📺 Disponible en:</p>
                        <div className="flex flex-wrap gap-2">
                          {movie.providers.slice(0, 6).map((provider) => (
                            <div
                              key={provider.id}
                              className="relative group"
                              title={provider.name}
                            >
                              <img
                                src={provider.logo}
                                alt={provider.name}
                                className="w-12 h-12 rounded-xl object-cover shadow-md hover:scale-125 transition-all border border-cyan-500/30 hover:border-cyan-500/60"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal de género */}
        {showGenreModal && (
          <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 backdrop-blur-xl">
            <div className="bg-gradient-to-br from-gray-950 to-purple-950/80 rounded-3xl p-8 max-w-6xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border-2 border-cyan-500/30">
              <div className="flex items-center justify-between mb-8 sticky top-0 bg-gradient-to-br from-gray-950 to-purple-950/80 pb-6 z-10 backdrop-blur-sm">
                <div className="flex items-center gap-4">
                  <span className="text-5xl">{selectedGenre?.emoji}</span>
                  <div>
                    <h2 className="text-3xl font-bold bg-gradient-to-r from-cyan-300 to-pink-300 bg-clip-text text-transparent">
                      {selectedGenre?.name}
                    </h2>
                    <p className="text-gray-400 mt-1">Películas disponibles en streaming</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGenreModal(false)}
                  className="text-gray-400 hover:text-white text-2xl bg-gray-800/50 hover:bg-gray-800/80 rounded-full p-3 backdrop-blur-sm border border-cyan-500/20 hover:border-cyan-500/40 transition"
                >
                  <X size={24} />
                </button>
              </div>

              {genreError ? (
                <div className="text-center py-16">
                  <div className="text-6xl mb-6">😢</div>
                  <p className="text-2xl text-gray-300 mb-3">{genreError}</p>
                  <p className="text-gray-400 mb-8">Intenta con otra categoría o verifica tu conexión</p>
                  <button
                    onClick={() => setShowGenreModal(false)}
                    className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 px-8 py-3 rounded-xl font-semibold"
                  >
                    Entendido
                  </button>
                </div>
              ) : genreMovies.length === 0 && !isLoadingGenre ? (
                <div className="text-center py-16">
                  <div className="animate-spin rounded-full h-16 w-16 border-4 border-cyan-500 border-t-transparent mx-auto mb-6"></div>
                  <p className="text-xl text-gray-400">Buscando películas mágicas...</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {genreMovies.map((movie) => (
                      <div
                        key={movie.id}
                        className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-sm rounded-2xl overflow-hidden shadow-lg border border-cyan-500/10 hover:border-pink-500/30 transition-all duration-300 hover:scale-105 group"
                      >
                        {movie.poster_path && (
                          <img
                            src={`${TMDB_IMAGE_BASE}${movie.poster_path}`}
                            alt={movie.title}
                            className="w-full h-60 object-cover group-hover:scale-110 transition duration-500"
                          />
                        )}
                        <div className="p-5">
                          <h3 className="font-bold mb-2 line-clamp-1 group-hover:text-cyan-300 transition">
                            {movie.title}
                          </h3>
                          <div className="flex items-center gap-2 text-sm text-gray-400 mb-3">
                            <span>{movie.release_date?.split('-')[0]}</span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3 fill-yellow-500" />
                              {movie.vote_average.toFixed(1)}
                            </span>
                          </div>
                          
                          {movie.providers && movie.providers.length > 0 ? (
                            <div className="mb-4">
                              <p className="text-xs text-cyan-300 mb-2">Disponible en:</p>
                              <div className="flex flex-wrap gap-2">
                                {movie.providers.slice(0, 4).map((provider) => (
                                  <img
                                    key={provider.id}
                                    src={provider.logo}
                                    alt={provider.name}
                                    title={provider.name}
                                    className="w-10 h-10 rounded-lg object-cover border border-cyan-500/20 hover:border-cyan-500/50 transition"
                                  />
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="mb-4">
                              <p className="text-xs text-gray-500 mb-2">No disponible en streaming</p>
                            </div>
                          )}

                          <button
                            onClick={() => addMovie(movie)}
                            className="w-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 py-2.5 rounded-lg font-semibold shadow-lg hover:shadow-[0_0_15px_#ff69b4] transition-all"
                          >
                            Agregar 💕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {canLoadMoreGenre && !isLoadingGenre && (
                    <div className="mt-10 text-center">
                      <button
                        onClick={() => fetchMoviesByGenre(selectedGenre, true)}
                        disabled={isLoadingGenre}
                        className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 px-8 py-4 rounded-xl font-semibold shadow-lg hover:shadow-[0_0_25px_#00ffff] transition-all flex items-center gap-3 mx-auto disabled:opacity-50"
                      >
                        <ChevronDown size={22} />
                        Ver más películas ({genreMovies.length}/100)
                      </button>
                    </div>
                  )}

                  {!canLoadMoreGenre && genreMovies.length > 0 && (
                    <div className="text-center mt-8 py-6 border-t border-cyan-500/20">
                      <p className="text-gray-400 text-lg">
                        ¡Has visto todas las películas disponibles! 🎬
                      </p>
                      <p className="text-sm text-gray-500 mt-2">
                        {genreMovies.length} películas encontradas
                      </p>
                    </div>
                  )}

                  {isLoadingGenre && genreMovies.length > 0 && (
                    <div className="text-center py-10">
                      <div className="animate-spin rounded-full h-14 w-14 border-4 border-cyan-500 border-t-transparent mx-auto mb-4"></div>
                      <p className="text-cyan-300">Cargando más películas mágicas...</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Modal de estrenos - CORREGIDO: Ahora usa handleOpenNewReleases */}
        {showNewReleases && (
          <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 backdrop-blur-xl">
            <div className="bg-gradient-to-br from-gray-950 to-purple-950/80 rounded-3xl p-8 max-w-6xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border-2 border-pink-500/30">
              <div className="flex items-center justify-between mb-8 sticky top-0 bg-gradient-to-br from-gray-950 to-purple-950/80 pb-6 z-10 backdrop-blur-sm">
                <div>
                  <h2 className="text-3xl font-bold bg-gradient-to-r from-pink-300 to-rose-300 bg-clip-text text-transparent">
                    🎬 Nuevos Estrenos en Streaming
                  </h2>
                  <p className="text-gray-400 mt-1">Últimas películas agregadas a plataformas (máximo 50)</p>
                </div>
                <button
                  onClick={() => setShowNewReleases(false)}
                  className="text-gray-400 hover:text-white text-2xl bg-gray-800/50 hover:bg-gray-800/80 rounded-full p-3 backdrop-blur-sm border border-pink-500/20 hover:border-pink-500/40 transition"
                >
                  <X size={24} />
                </button>
              </div>

              {releasesError ? (
                <div className="text-center py-16">
                  <div className="text-6xl mb-6">🎬</div>
                  <p className="text-2xl text-gray-300 mb-3">{releasesError}</p>
                  <p className="text-gray-400">Intenta de nuevo más tarde</p>
                </div>
              ) : newReleases.length === 0 && !isLoadingReleases ? (
                <div className="text-center py-16">
                  <div className="animate-spin rounded-full h-16 w-16 border-4 border-pink-500 border-t-transparent mx-auto mb-6"></div>
                  <p className="text-xl text-gray-400">Buscando estrenos...</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {newReleases.map((movie) => (
                      <div
                        key={movie.id}
                        className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-sm rounded-2xl overflow-hidden shadow-lg border border-pink-500/10 hover:border-cyan-500/30 transition-all duration-300 hover:scale-105 group"
                      >
                        {movie.poster_path && (
                          <img
                            src={`${TMDB_IMAGE_BASE}${movie.poster_path}`}
                            alt={movie.title}
                            className="w-full h-60 object-cover group-hover:scale-110 transition duration-500"
                          />
                        )}
                        <div className="p-5">
                          <h3 className="font-bold mb-2 line-clamp-1 group-hover:text-pink-300 transition">
                            {movie.title}
                          </h3>
                          <div className="flex items-center gap-2 text-sm text-gray-400 mb-3">
                            <span>{movie.release_date?.split('-')[0]}</span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3 fill-yellow-500" />
                              {movie.vote_average.toFixed(1)}
                            </span>
                          </div>

                          {movie.providers && movie.providers.length > 0 ? (
                            <div className="mb-4">
                              <p className="text-xs text-pink-300 mb-2">Disponible en:</p>
                              <div className="flex flex-wrap gap-2">
                                {movie.providers.slice(0, 4).map((provider) => (
                                  <img
                                    key={provider.id}
                                    src={provider.logo}
                                    alt={provider.name}
                                    title={provider.name}
                                    className="w-10 h-10 rounded-lg object-cover border border-pink-500/20 hover:border-pink-500/50 transition"
                                  />
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="mb-4">
                              <p className="text-xs text-gray-500 mb-2">Próximamente en streaming</p>
                            </div>
                          )}

                          <button
                            onClick={() => addMovie(movie)}
                            className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 py-2.5 rounded-lg font-semibold shadow-lg hover:shadow-[0_0_15px_#00ffff] transition-all"
                          >
                            Agregar 💖
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Botón Ver Más para estrenos */}
                  {canLoadMoreReleases && !isLoadingReleases && (
                    <div className="mt-10 text-center">
                      <button
                        onClick={() => fetchNewReleases(true)}
                        disabled={isLoadingReleases}
                        className="bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 px-8 py-4 rounded-xl font-semibold shadow-lg hover:shadow-[0_0_25px_#ff69b4] transition-all flex items-center gap-3 mx-auto disabled:opacity-50"
                      >
                        <ChevronDown size={22} />
                        Ver más estrenos ({newReleases.length}/50)
                      </button>
                    </div>
                  )}

                  {!canLoadMoreReleases && newReleases.length > 0 && (
                    <div className="text-center mt-8 py-6 border-t border-pink-500/20">
                      <p className="text-gray-400 text-lg">
                        ¡Has visto todos los estrenos disponibles! 🎉
                      </p>
                      <p className="text-sm text-gray-500 mt-2">
                        {newReleases.length} estrenos encontrados (máximo 50)
                      </p>
                    </div>
                  )}

                  {isLoadingReleases && newReleases.length > 0 && (
                    <div className="text-center py-10">
                      <div className="animate-spin rounded-full h-14 w-14 border-4 border-pink-500 border-t-transparent mx-auto mb-4"></div>
                      <p className="text-pink-300">Cargando más estrenos...</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Modal personalizado mejorado */}
        {showModal && (
          <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4 backdrop-blur-xl">
            <div className="bg-gradient-to-br from-gray-950 to-purple-950/90 rounded-3xl p-10 max-w-lg w-full shadow-2xl border-2 border-cyan-500/30 animate-scale-in">
              <div className="text-center">
                {modalContent.type === 'random' && (
                  <div className="text-7xl mb-6 animate-bounce">🎲💖</div>
                )}
                {modalContent.type === 'success' && (
                  <div className="text-7xl mb-6 animate-pulse">✨🎬</div>
                )}
                {modalContent.type === 'info' && (
                  <div className="text-7xl mb-6">💕</div>
                )}
                {modalContent.type === 'error' && (
                  <div className="text-7xl mb-6">😢</div>
                )}
                {modalContent.type === 'confirm' && (
                  <div className="text-7xl mb-6">🗑️</div>
                )}
                
                <h3 className="text-3xl font-bold mb-4 bg-gradient-to-r from-cyan-300 to-pink-300 bg-clip-text text-transparent">
                  {modalContent.title}
                </h3>
                <p className="text-lg text-gray-300 mb-8 leading-relaxed">
                  {modalContent.message}
                </p>
                
                {modalContent.type === 'confirm' ? (
                  <div className="flex gap-4">
                    <button
                      onClick={() => setShowModal(false)}
                      className="flex-1 bg-gradient-to-r from-gray-700 to-gray-800 hover:from-gray-600 hover:to-gray-700 py-3.5 rounded-xl font-semibold shadow-lg transition-all"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={deleteMovie}
                      className="flex-1 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 py-3.5 rounded-xl font-semibold shadow-lg hover:shadow-[0_0_20px_#ff3333] transition-all"
                    >
                      Eliminar
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowModal(false)}
                    className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 py-3.5 rounded-xl font-semibold shadow-lg hover:shadow-[0_0_25px_#00ffff] transition-all"
                  >
                    ¡Entendido! ✨
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;