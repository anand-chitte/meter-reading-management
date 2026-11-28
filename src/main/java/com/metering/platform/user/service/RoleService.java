package com.metering.platform.user.service;

import com.metering.platform.user.RoleRepository;
import com.metering.platform.user.entity.Role;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class RoleService {

    private final RoleRepository roleRepository;

    public RoleService(RoleRepository roleRepository) {
        this.roleRepository = roleRepository;
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public void createRole(Role role) {
        if (role.getName() == null || role.getName().isBlank()) {
            throw new IllegalArgumentException("role name required");
        }
        if (roleRepository.findByName(role.getName()).isPresent()) {
            throw new IllegalArgumentException("role already exists");
        }
        roleRepository.save(Role.builder().name(role.getName()).build());
    }

    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public List<Role> listRoles() {
        return roleRepository.findAll();
    }
}
