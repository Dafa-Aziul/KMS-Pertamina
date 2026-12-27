"""Schema khusus endpoint SolDes Import & KMS 10-Section Export."""

from typing import Optional

from pydantic import BaseModel, Field

from app.api.schemas_document import DocumentMetadata


class KmsImageAttachmentIn(BaseModel):
    title: Optional[str] = None
    diagram_type: Optional[str] = None
    image_base64: str


class KmsFeatureFlowIn(BaseModel):
    flow_name: str
    flow_type: Optional[str] = "FLOWCHART"
    description: Optional[str] = None
    image_base64: Optional[str] = None


class KmsFeatureScreenIn(BaseModel):
    screen_name: str
    description: Optional[str] = None
    image_base64: Optional[str] = None


class KmsFeatureIn(BaseModel):
    feature_name: str
    description: Optional[str] = None
    role_names: list[str] = Field(default_factory=list)
    flows: list[KmsFeatureFlowIn] = Field(default_factory=list)
    screens: list[KmsFeatureScreenIn] = Field(default_factory=list)


class KmsSectionsIn(BaseModel):
    about: dict[str, Optional[str]] = Field(default_factory=dict)
    information: dict[str, Optional[str]] = Field(default_factory=dict)
    links: list[dict[str, Optional[str]]] = Field(default_factory=list)
    roles: list[dict[str, Optional[str]]] = Field(default_factory=list)
    role_attachments: list[KmsImageAttachmentIn] = Field(default_factory=list)
    features: list[KmsFeatureIn] = Field(default_factory=list)
    architecture_layers: list[dict[str, Optional[str | int]]] = Field(default_factory=list)
    architecture_diagrams: list[KmsImageAttachmentIn] = Field(default_factory=list)
    tech_stack: list[dict[str, Optional[str]]] = Field(default_factory=list)
    history: list[dict[str, Optional[str]]] = Field(default_factory=list)
    team: list[dict[str, Optional[str]]] = Field(default_factory=list)


class GenerateFromKmsRequest(BaseModel):
    """Body untuk endpoint POST /documents/generate-from-kms."""

    project_name: Optional[str] = None
    application_type: str = "WEB_APPLICATION"
    document_type: str = "BOTH"  # "SDD" | "UAT" | "BOTH"
    mode: str = "AI_ENRICHED"  # "AI_ENRICHED" | "DIRECT_EXPORT"
    template_id: str = "premco"
    document_metadata: Optional[DocumentMetadata] = None
    logo_base64: Optional[str] = None
    sections: KmsSectionsIn
