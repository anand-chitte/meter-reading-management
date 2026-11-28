package com.metering.platform.division;

import com.metering.platform.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "division")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Division extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "division_code", nullable = false, unique = true)
    private String divisionCode;

    @Column(name = "division_name", nullable = false)
    private String divisionName;
}
