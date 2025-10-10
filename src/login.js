import './login.css'

const formLogin = document.getElementById('formLogin');
formLogin.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('campoEmail').value;
    const password = document.getElementById('campoSenha').value;
    auth.signInWithEmailAndPassword(email, password)
        .then((userCredential) => {
            console.log('Usuário logado:', userCredential.user);
            window.location.href = 'ipriced.html';
        })
        .catch((error) => {
            console.error('Erro de login:', error);
            alert('E-mail ou senha incorretos.');
        });
});
const forgotPasswordLink = document.getElementById('forgotPasswordLink');
const resetPasswordModal = document.getElementById('resetPasswordModal');
const btnCancelReset = document.getElementById('btnCancelReset');
const formResetPassword = document.getElementById('formResetPassword');
const resetMessage = document.getElementById('resetMessage');
forgotPasswordLink.addEventListener('click', (e) => {
    e.preventDefault();
    resetMessage.innerHTML = '';
    resetMessage.className = 'reset-message';
    document.getElementById('campoEmailReset').value = '';
    resetPasswordModal.style.display = 'flex';
});
btnCancelReset.addEventListener('click', () => {
    resetPasswordModal.style.display = 'none';
});
window.addEventListener('click', (e) => {
    if (e.target === resetPasswordModal) {
        resetPasswordModal.style.display = 'none';
    }
});
formResetPassword.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('campoEmailReset').value;
    const btnSendReset = document.getElementById('btnSendReset');
    btnSendReset.disabled = true;
    btnSendReset.textContent = 'Enviando...';
    resetMessage.innerHTML = '';
    resetMessage.className = 'reset-message';
    auth.sendPasswordResetEmail(email)
        .then(() => {
            resetMessage.textContent = 'Sucesso! Verifique sua caixa de entrada (e a pasta de spam).';
            resetMessage.classList.add('success');
            setTimeout(() => {
                resetPasswordModal.style.display = 'none';
            }, 5000);
        })
        .catch((error) => {
            console.error('Erro ao enviar e-mail de redefinição:', error);
            if (error.code === 'auth/user-not-found') {
                resetMessage.textContent = 'Este e-mail não foi encontrado em nosso sistema.';
            } else {
                resetMessage.textContent = 'Ocorreu um erro. Tente novamente mais tarde.';
            }
            resetMessage.classList.add('error');
        })
        .finally(() => {
            btnSendReset.disabled = false;
            btnSendReset.textContent = 'Enviar Link';
        });
});