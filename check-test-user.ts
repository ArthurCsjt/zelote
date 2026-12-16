
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? '';
const SUPABASE_PUBLISHABLE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error('Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no ambiente.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

async function checkUser() {
    console.log('🔍 Verificando usuário teste@sj.pro.br...');

    // Consultar a tabela profiles diretamente
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('email', 'teste@sj.pro.br')
        .maybeSingle();

    if (error) {
        console.error('❌ Erro ao consultar profiles:', error.message);
        return;
    }

    if (data) {
        console.log('✅ Usuário encontrado no banco de dados!');
        console.log('Dados do Perfil:', JSON.stringify(data, null, 2));
    } else {
        console.log('❌ Usuário teste@sj.pro.br NÃO encontrado na tabela de perfis.');
        console.log('Dica: Como eu não tenho a chave de administrador (Service Role), não consigo criar o usuário no sistema de autenticação diretamente.');
        console.log('Ação Sugerida: Use a tela de cadastro do aplicativo para registrar o e-mail teste@sj.pro.br. As regras que configuramos no banco de dados farão o resto automaticamente!');
    }
}

checkUser();
