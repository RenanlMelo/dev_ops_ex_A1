package com.example.devopsac1.af.internal;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Map;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name = "af.enabled", havingValue = "true")
public class AfIdentity {
    public record User(String id, String username, String name, String role, Long studentId) {
        void admin() { if (!"ADMIN".equals(role)) { throw new AfException(403, "Acesso administrativo necessário."); } }
    }
    private final AfStore store;
    public AfIdentity(AfStore store) { this.store = store; }

    Map<String, Object> login(String username, String password) {
        Map<String, Object> account;
        try { account = store.one("SELECT * FROM af_account WHERE username=?", username); }
        catch (AfException e) { throw new AfException(401, "Usuário ou senha inválidos."); }
        if (!matches(password, (String) account.get("password"))) { throw new AfException(401, "Usuário ou senha inválidos."); }
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        store.jdbc().update("INSERT INTO af_session VALUES (?, ?, ?)", digest(token), account.get("id"), AfStore.now() + 28_800_000L);
        return Map.of("token", token, "user", user(account));
    }

    User authenticate(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) { throw new AfException(401, "Faça login para continuar."); }
        try {
            return user(store.one("SELECT a.* FROM af_account a JOIN af_session s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires_at>?", digest(authorization.substring(7)), AfStore.now()));
        } catch (AfException e) { throw new AfException(401, "Sessão inválida ou expirada."); }
    }

    void logout(String authorization) { store.jdbc().update("DELETE FROM af_session WHERE token_hash=?", digest(authorization.substring(7))); }
    private static User user(Map<String, Object> row) {
        Number student = (Number) row.get("student_id");
        return new User((String) row.get("id"), (String) row.get("username"), (String) row.get("name"), (String) row.get("role"), student == null ? null : student.longValue());
    }
    static String hash(String password) {
        byte[] salt = new byte[16]; new SecureRandom().nextBytes(salt);
        return HexFormat.of().formatHex(salt) + ":" + derive(password, salt);
    }
    private static boolean matches(String password, String hash) {
        String[] parts = hash.split(":");
        return MessageDigest.isEqual(parts[1].getBytes(StandardCharsets.US_ASCII), derive(password, HexFormat.of().parseHex(parts[0])).getBytes(StandardCharsets.US_ASCII));
    }
    private static String derive(String password, byte[] salt) {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, 120_000, 256);
        try { return HexFormat.of().formatHex(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded()); }
        catch (java.security.GeneralSecurityException e) { throw new IllegalStateException(e); }
        finally { spec.clearPassword(); }
    }
    private static String digest(String token) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
