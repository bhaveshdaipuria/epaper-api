// edition-permission.interface.ts

import mongoose from "mongoose";

export interface EditionPermission {
    editionId: mongoose.Schema.Types.ObjectId;
    editionName: string;
    editionCode: string;
    groupName: string;
    groupCode: string;
  }
  