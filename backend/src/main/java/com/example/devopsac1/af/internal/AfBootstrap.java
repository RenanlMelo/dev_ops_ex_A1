package com.example.devopsac1.af.internal;

import java.util.List;
import com.example.devopsac1.aluno.api.StudentCommand;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = {"af.enabled", "af.demo-enabled"}, havingValue = "true")
public class AfBootstrap implements ApplicationRunner {
    private final AfStore store;
    private final StudentCommand students;
    private final String password;
    public AfBootstrap(AfStore store, StudentCommand students, @Value("${af.demo-password:Af2026!}") String password) { this.store = store; this.students = students; this.password = password; }
    @Override
    public void run(ApplicationArguments args) {
        for (String[] item : List.of(new String[]{"renan", "Renan Lara Melo", "ADMIN"}, new String[]{"kevin", "Kevin Suzuki Scavassin", "ADMIN"}, new String[]{"roberto", "Roberto Dutra Fernandes Filho", "ADMIN"}, new String[]{"professora", "Professora", "ADMIN"}, new String[]{"colaborador", "Colaborador de demonstração", "LEARNER"})) {
            if (store.jdbc().queryForObject("SELECT COUNT(*) FROM af_account WHERE username=?", Integer.class, item[0]) == 0) {
                Long studentId = students.create(item[1]).id();
                store.jdbc().update("INSERT INTO af_account VALUES (?, ?, ?, ?, ?, ?)", AfStore.id(), item[0], item[1], AfIdentity.hash(password), item[2], studentId);
            }
        }
    }
}
