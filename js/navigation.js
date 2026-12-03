// Controla a troca entre as telas: Menu, Pokédex, Batalha, Quiz,
// Conquistas e Hall da Fama.

const screens = {
    menu: document.getElementById('menuScreen'),
    pokedex: document.getElementById('pokedexScreen'),
    battle: document.getElementById('battleScreen'),
    quiz: document.getElementById('quizScreen'),
    achievements: document.getElementById('achievementsScreen'),
    hallOfFame: document.getElementById('hallOfFameScreen'),
};

const showScreen = (name) => {
    Object.entries(screens).forEach(([key, el]) => {
        el.classList.toggle('active', key === name);
    });
    window.scrollTo(0, 0);
    // Sai da tela do Quiz com um contrarrelógio rodando em segundo plano:
    // pausa o timer em vez de deixar ele terminando escondido.
    if (name !== 'quiz' && typeof stopTimedCountdown === 'function') stopTimedCountdown();
};

// Mascote da tela do menu: um sprite animado sorteado a cada visita.
const menuSprite = document.getElementById('menuSprite');
const showMenuSprite = () => {
    const id = 1 + Math.floor(Math.random() * 649); // só há GIFs até a 5ª geração
    menuSprite.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`;
};
menuSprite.addEventListener('error', () => menuSprite.removeAttribute('src'));
showMenuSprite();

document.getElementById('goPokedex').addEventListener('click', () => showScreen('pokedex'));
document.getElementById('goBattle').addEventListener('click', () => showScreen('battle'));
document.getElementById('goAchievements').addEventListener('click', () => {
    renderAchievementsScreen();
    showScreen('achievements');
});
document.getElementById('goHallOfFame').addEventListener('click', () => {
    renderHallOfFameScreen();
    showScreen('hallOfFame');
});
document.getElementById('goQuiz').addEventListener('click', () => {
    showScreen('quiz');
    if (quizMode === 'timed') {
        showTimedIntro();
    } else {
        loadQuizRound();
    }
});

document.querySelectorAll('[data-back]').forEach((button) => {
    button.addEventListener('click', () => {
        showMenuSprite();
        showScreen('menu');
    });
});
