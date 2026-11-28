package com.metering.platform.user;


import com.metering.platform.user.entity.Role;
import com.metering.platform.user.service.RoleService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/roles")
public class RoleController {

    private final RoleService roleService;

    public RoleController(RoleService roleService) {
        this.roleService = roleService;
    }

    @GetMapping
    public List<Role> listRoles() {
        return roleService.listRoles();
    }

    @PostMapping
    public ResponseEntity<?> createRole(@RequestBody Role role) {
        roleService.createRole(role);
        return ResponseEntity.ok().build();
    }
}
