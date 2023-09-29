import { SetMetadata } from "@nestjs/common";

export const Public = () => SetMetadata("isPublic", true);
/*
Basically a function which that returns the call to set meta data to true
*/