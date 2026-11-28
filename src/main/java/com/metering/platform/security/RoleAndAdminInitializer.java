package com.metering.platform.security;

import com.metering.platform.user.RoleRepository;
import com.metering.platform.user.UserRepository;
import com.metering.platform.user.entity.Role;
import com.metering.platform.user.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NonNull;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class RoleAndAdminInitializer implements ApplicationRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(@NonNull ApplicationArguments args) {
        initializeRoles();
        initializeAdminUser();
    }

    private void initializeRoles() {
        if (roleRepository.count() == 0) {
            log.info("Initializing default roles...");

            Role adminRole = Role.builder()
                    .name("ROLE_ADMIN")
                    .build();
            roleRepository.save(adminRole);

            Role userRole = Role.builder()
                    .name("ROLE_USER")
                    .build();
            roleRepository.save(userRole);

            log.info("Default roles created: ROLE_ADMIN, ROLE_USER");
        } else {
            log.info("Roles already exist. Skipping role initialization.");
        }
    }

    private void initializeAdminUser() {
        if (userRepository.findByUsername("admin").isEmpty()) {
            log.info("Initializing default admin user...");

            Role adminRole = roleRepository.findByName("ROLE_ADMIN")
                    .orElseThrow(() -> new RuntimeException("ROLE_ADMIN not found. Ensure roles are initialized first."));

            Set<Role> roles = new HashSet<>();
            roles.add(adminRole);

            User adminUser = User.builder()
                    .username("admin")
                    .password(passwordEncoder.encode("admin123"))
                    .roles(roles)
                    .build();

            userRepository.save(adminUser);
            log.info("Default admin user created with username: admin");
        } else {
            log.info("Admin user already exists. Skipping admin user initialization.");
        }
    }
}


