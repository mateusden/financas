-- Rode no SQL Editor do Supabase DEPOIS de criar seu usuário. Troque o e-mail.
insert into private.app_owner (user_id)
select id from auth.users where email = 'SEU_EMAIL_AQUI'
on conflict (singleton) do update set user_id = excluded.user_id;

-- Deve retornar 1 linha. Se vier vazio, o e-mail está diferente do cadastrado.
select u.email from private.app_owner o join auth.users u on u.id = o.user_id;
