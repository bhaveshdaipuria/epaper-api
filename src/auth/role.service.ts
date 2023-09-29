import { Injectable,Logger,
    InternalServerErrorException,
    NotFoundException,
    BadRequestException,
    ConflictException,
    UnauthorizedException,
    ForbiddenException,
 } from "@nestjs/common"
import { InjectModel } from "@nestjs/mongoose"
import { Model } from "mongoose"
import { Role, RoleDocument } from "src/schemas/role.schema"
import { roleDTO } from "./auth.dto"


export class RoleService{
    private readonly logger = new Logger(RoleService.name)

    constructor(
        @InjectModel(Role.name) private RoleModel : Model<Role>
    ){}


    async createRole(roleDTO:roleDTO, userId) : Promise<RoleDocument>{
        const {name, roleId} = roleDTO;
    
        try {
            const newRole = new this.RoleModel({
                name, roleId, createdBy : userId
            })
            const role = await newRole.save();
            this.logger.log(`Role ${name} created successfully with Id : ${roleId}`)
            return role;
        } catch (error) {
            if (
                error instanceof ConflictException ||
                error instanceof BadRequestException ||
                error instanceof NotFoundException
              ) {
                throw error;
              }
              throw new InternalServerErrorException(
                `Error while creating user ${error.message}`,
              );
        }
    }

    async getRoles() : Promise<RoleDocument[]>{
        try {
            return await this.RoleModel.find()
        } catch (error) {
            if (
                error instanceof ConflictException ||
                error instanceof BadRequestException ||
                error instanceof NotFoundException
              ) {
                throw error;
              }
              throw new InternalServerErrorException(
                `Error while creating user ${error.message}`,
              );
        }
    }

    async getRoleByName(name:string):Promise<RoleDocument>{
        try {
            return this.RoleModel.findOne({name:name})
        } catch (error) {
            if (
                error instanceof ConflictException ||
                error instanceof BadRequestException ||
                error instanceof NotFoundException
              ) {
                throw error;
              }
              throw new InternalServerErrorException(
                `Error while creating user ${error.message}`,
              );
        }
    }
}